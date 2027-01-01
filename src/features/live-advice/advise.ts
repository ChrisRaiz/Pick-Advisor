import type { Context, MatchState, Prediction } from '../advice/predict';
import { lookup, matchup, pickableHeroes, predict, rankPicks, synergy } from '../advice/predict';
import { swapValue } from '../advice/swap';
import type { LiveMatch } from './live-match';

export interface Pick extends Prediction {
  // What speaks for the hero, the strongest first
  reasons: string[];
  // Hardly ever played
  isNew: boolean;
}

export interface Swap extends Pick {
  // Points over the current hero, before and after what a swap costs
  gain: number;
  net: number;
  suggest: boolean;
}

type Modes = Record<string, string>;

// How many of the player's heroes stand for what they usually play
const kUsual = 5;
// Points that are too few to mention
const kWorthSaying = 0.5;
const kReasons = 2;
// Matches or hours before a hero counts as one the player plays
const kFewestPlayed = 1;
const kAllMaps = 'All Maps';

const list = (names: string[]) => names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

// The heroes the player uses most, with shares that add up to 1
export function usualHeroes({ tailoring, traits }: Context): { hero: string, share: number }[] {
  const most = Object.entries(tailoring.experience).filter(([hero, matches]) => traits[hero] && matches > 0)
    .sort(([, a], [, b]) => b - a).slice(0, kUsual);
  const total = most.reduce((sum, [, matches]) => sum + matches, 0);

  return most.map(([hero, matches]) => ({ hero, share: matches / total }));
}

// The maps on offer, best first, by how well the player's usual heroes do there
export function mapAdvice(maps: string[], context: Context, modes: Modes) {
  const usual = usualHeroes(context);

  return usual.length ? maps.map(map => {
    const picks = usual.map(({ hero, share }) => ({ share, ...predict({ hero, map, mode: modes[map], allies: [], enemies: [] }, context) }));
    const best = [...picks].sort((a, b) => b.chance - a.chance)[0];

    return { map, mode: modes[map], chance: picks.reduce((sum, { share, chance }) => sum + share * chance, 0), hero: best.hero, heroChance: best.chance };
  }).sort((a, b) => b.chance - a.chance) : [];
}

// The heroes worth banning, best first: how much they hurt, how often they show up, and whether others will ban them
export function banAdvice(maps: string[], context: Context, modes: Modes) {
  const { baseline } = context;
  const usual = usualHeroes(context);
  const places = maps.length ? maps : [''];

  return usual.length ? Object.keys(context.traits).filter(hero => usual.every(one => one.hero !== hero)).map(hero => {
    const harm = average(places.map(map => usual.reduce((sum, one) => {
      const match = { hero: one.hero, map, mode: modes[map], allies: [] };

      return sum + one.share * (predict({ ...match, enemies: [] }, context).chance - predict({ ...match, enemies: [hero] }, context).chance);
    }, 0)));
    const banned = average(places.map(map => lookup(baseline.bans || {}, map, hero) ?? lookup(baseline.bans || {}, kAllMaps, hero) ?? 0)) / 100;
    const faced = (baseline.heroes[hero]?.pick ?? 0) / 100;

    return { hero, harm, banned, faced, value: harm * faced * (1 - banned) };
  }).filter(({ value }) => value > 0).sort((a, b) => b.value - a.value) : [];
}

function reasonsFor({ hero, breakdown }: Prediction, { map, allies, enemies }: MatchState, context: Context): string[] {
  const { baseline, weights: { trust } } = context;
  const points = (factors: string[]) => breakdown.filter(({ factor }) => factors.includes(factor)).reduce((sum, one) => sum + one.points, 0);
  const strongest = (others: string[], pointsOf: (other: string) => number) =>
    others.map(name => ({ name, points: pointsOf(name) })).filter(other => other.points >= kWorthSaying).sort((a, b) => b.points - a.points).slice(0, 2);
  const beats = strongest(enemies, enemy => trust.matchups * matchup(baseline, hero, enemy));
  const helps = strongest(allies, ally => trust.synergies * synergy(baseline, hero, ally));
  const total = (others: { points: number }[]) => others.reduce((sum, one) => sum + one.points, 0);

  return [
    { points: points(['hero']), text: 'Strong at your rank' },
    { points: trust.map * (lookup(baseline.maps, map, hero) ?? 0), text: `Good on ${map}` },
    { points: total(beats), text: `Good against ${list(beats.map(({ name }) => name))}` },
    { points: total(helps), text: `Works well with ${list(helps.map(({ name }) => name))}` },
    { points: points(['yourOverall', 'yourHero', 'yourMode', 'yourMap', 'yourMatchups']), text: 'You do well on them' }
  ].filter(reason => reason.points >= kWorthSaying).sort((a, b) => b.points - a.points).slice(0, kReasons).map(({ text }) => text);
}

// Every hero the player can have now, best first. Their current one is among them.
export function pickAdvice(live: LiveMatch, context: Context, modes: Modes): Pick[] {
  const { map, bans, allies, enemies, heroes, isRoleQueue } = live;
  const current = heroes[heroes.length - 1]?.hero ?? usualHeroes(context)[0]?.hero;
  const role = isRoleQueue ? context.traits[current]?.role : undefined;
  const match = { map, mode: modes[map], allies, enemies };

  return rankPicks(match, pickableHeroes(context.traits, { role, banned: bans, taken: allies }), context).map(pick => ({
    ...pick, reasons: reasonsFor(pick, { ...match, hero: pick.hero }, context),
    isNew: (context.tailoring.experience[pick.hero] || 0) < kFewestPlayed && (context.hours?.[pick.hero] || 0) < kFewestPlayed
  }));
}

// The other heroes next to the current one, by what's left of the gain after the cost of swapping
export function swapAdvice(live: LiveMatch, context: Context, modes: Modes, elapsedMs: number) {
  const { heroes } = live;
  const picks = pickAdvice(live, context, modes);
  const now = heroes[heroes.length - 1];
  const current = picks.find(({ hero }) => hero === now?.hero);
  const { usualMatchSeconds, fewestSecondsLeft } = context.weights.swap;
  const situation = {
    matchSeconds: elapsedMs / 1000, secondsOnHero: (elapsedMs - (now?.from ?? 0)) / 1000, swapsSoFar: Math.max(0, heroes.length - 1),
    secondsLeft: Math.max(fewestSecondsLeft, usualMatchSeconds - elapsedMs / 1000)
  };
  const valueOf = (pick: Pick) => {
    const gain = pick.chance - current.chance;

    return { gain, ...swapValue({ ...situation, gain, playedBefore: heroes.some(({ hero }) => hero === pick.hero) }, context.weights) };
  };
  const swaps: Swap[] = current ? picks.filter(pick => pick !== current).map(pick => {
    const { gain, net, suggest } = valueOf(pick);

    return { ...pick, gain, net, suggest };
  }).sort((a, b) => b.net - a.net) : [];

  return { current, swaps, isOverSwapping: !!current && valueOf(current).overSwapping };
}
