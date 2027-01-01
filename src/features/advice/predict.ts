import type { HeroTraits } from './traits';
import type { Tailoring } from './tailoring';
import type { Weights } from './weights';
import { similarity } from './traits';
import { kOverall, mapKey, matchupKey, modeKey } from './tailoring';

type Table = Record<string, Record<string, number>>;

// Statistics for one format and rank
export interface Baseline {
  // Win and pick rate, in percent, and averages per 10 minutes by stat, named as in the game
  heroes: Record<string, { win: number, pick: number, per10?: Record<string, number> }>;
  // Points a hero gains on a map, beyond its own strength
  maps: Table;
  // Average map points by mode, for maps without statistics
  modes: Table;
  // Points a hero gains against an enemy hero, beyond both heroes' own strength
  matchups: Table;
  // Points a pair gains together, beyond both heroes' own strength
  synergies: Table;
  // Percent of matches in which a hero is banned, by map and for 'All Maps'. Only known for 5v5.
  bans?: Table;
}

export interface MatchState {
  map: string;
  // Such as Escort, left out when unknown
  mode?: string;
  hero: string;
  allies: string[];
  // Only the enemies seen so far
  enemies: string[];
}

export interface Context {
  baseline: Baseline;
  tailoring: Tailoring;
  traits: Record<string, HeroTraits>;
  weights: Weights;
  newHeroPenalty: boolean;
  // All-time hours by hero, from hoursNow
  hours?: Record<string, number>;
}

export interface Prediction {
  hero: string;
  // Percent
  chance: number;
  // The likely range is chance plus or minus this
  margin: number;
  // Points that add up, from 50, to the chance
  breakdown: { factor: string, points: number }[];
}

const kEven = 50;
const sum = (values: number[]) => values.reduce((total, v) => total + v, 0);
const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

export const lookup = (table: Table, a: string, b: string): number | undefined => table[a] && table[a][b];

// Points a hero gains against an enemy hero, whichever way round the statistics have them
export function matchup(b: Baseline, hero: string, enemy: string) {
  return lookup(b.matchups, hero, enemy) ?? -(lookup(b.matchups, enemy, hero) ?? 0);
}

export const synergy = (b: Baseline, hero: string, ally: string) =>
  lookup(b.synergies, hero, ally) ?? lookup(b.synergies, ally, hero) ?? 0;

const teamSynergy = (b: Baseline, team: string[]) =>
  sum(team.map((hero, i) => sum(team.slice(i + 1).map(ally => synergy(b, hero, ally)))));

function newHeroPenalty(hero: string, { baseline, tailoring, traits, weights, hours = {} }: Context) {
  const own = traits[hero];

  if (!own) {
    return 0;
  }

  const { pointsPerDifficulty, rarePoints, rareBelow, matchesPerHour } = weights.newHero;
  const stats = baseline.heroes[hero];
  const start = own.difficulty * pointsPerDifficulty +
    (stats && stats.pick < rareBelow ? rarePoints : 0);
  const played = Object.keys({ ...tailoring.experience, ...hours });
  const readiness = played.map(other => {
    // The hours may include the matches, so they aren't added together
    const matches = Math.max(tailoring.experience[other] || 0, (hours[other] || 0) * matchesPerHour);

    return traits[other]
      ? similarity(own, traits[other]) * matches / (matches + weights.halfTrustMatches)
      : 0;
  });

  return -start * (1 - Math.max(0, ...readiness));
}

export function predict(match: MatchState, context: Context): Prediction {
  const { baseline: b, tailoring, weights: w } = context;
  const { hero, map, mode, allies, enemies } = match;
  const strength = (h: string) => (b.heroes[h] ? b.heroes[h].win - kEven : 0);
  const onMap = (h: string) => lookup(b.maps, map, h) ??
    w.trust.modeAverage * (mode && lookup(b.modes, mode, h) || 0);
  const others = (effect: (h: string) => number) =>
    w.trust.otherPlayers * (sum(allies.map(effect)) - sum(enemies.map(effect)));
  const team = [hero, ...allies];
  const learned = (key: string) => tailoring.effects[key] || 0;

  const yours = [
    { factor: 'yourOverall', points: learned(kOverall) },
    { factor: 'yourHero', points: learned(hero) },
    { factor: 'yourMode', points: mode ? learned(modeKey(hero, mode)) : 0 },
    { factor: 'yourMap', points: learned(mapKey(hero, map)) },
    { factor: 'yourMatchups', points: sum(enemies.map(e => learned(matchupKey(hero, e)))) }
  ];
  const yourTotal = sum(yours.map(l => l.points));
  const scale = yourTotal ? clamp(yourTotal, w.limit.tailoring) / yourTotal : 1;

  const breakdown = [
    { factor: 'hero', points: strength(hero) },
    { factor: 'teams', points: others(strength) },
    { factor: 'map', points: clamp(w.trust.map * (onMap(hero) + others(onMap)), w.limit.map) },
    {
      factor: 'matchups',
      points: clamp(
        w.trust.matchups * sum(team.map(h => sum(enemies.map(e => matchup(b, h, e))))),
        w.limit.matchups
      )
    },
    {
      factor: 'synergies',
      points: clamp(
        w.trust.synergies * (teamSynergy(b, team) - teamSynergy(b, enemies)),
        w.limit.synergies
      )
    },
    ...yours.map(l => ({ ...l, points: l.points * scale })),
    { factor: 'newHero', points: context.newHeroPenalty ? newHeroPenalty(hero, context) : 0 }
  ].filter(l => l.points !== 0);

  return {
    hero,
    chance: Math.max(1, Math.min(99, kEven + sum(breakdown.map(l => l.points)))),
    margin: 1.96 * kEven / Math.sqrt((tailoring.experience[hero] || 0) + w.halfTrustMatches),
    breakdown
  };
}

export function rankPicks(
  match: Omit<MatchState, 'hero'>,
  heroes: string[],
  context: Context
): Prediction[] {
  return heroes
    .map(hero => predict({ ...match, hero }, context))
    .sort((a, b) => b.chance - a.chance);
}

// Leave role out for Open Queue
export function pickableHeroes(
  traits: Record<string, HeroTraits>,
  { role, banned = [], taken = [], never = [] }:
    { role?: string, banned?: string[], taken?: string[], never?: string[] }
): string[] {
  const unavailable = [...banned, ...taken, ...never];

  return Object.keys(traits).filter(
    hero => (!role || traits[hero].role === role) && !unavailable.includes(hero)
  );
}

// For display only: how a hero's map points rank among all heroes, from 0 (worst) to 100 (best)
export function mapFit(baseline: Baseline, map: string, hero: string): number | undefined {
  const own = lookup(baseline.maps, map, hero);

  if (own === undefined) {
    return undefined;
  }

  const all = Object.values(baseline.maps[map]);
  const worse = all.filter(points => points < own).length;
  const better = all.filter(points => points > own).length;

  return worse + better ? Math.round(100 * worse / (worse + better)) : 50;
}
