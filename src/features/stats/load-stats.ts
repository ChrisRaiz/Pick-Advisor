import { loadBaseline, loadHeroes } from '../advice/baseline';
import type { Baseline } from '../advice/predict';
import { loadMatches, matchesChange } from '../match-log/match-store';
import { loadProfile } from '../profile/profile';
import type { Profile } from '../profile/profile';
import { kRankRoles, rankOf } from '../profile/ranks';
import { compareHero } from './compare';
import type { Comparison } from './compare';
import { matchStats } from './match-stats';
import type { MatchStats } from './match-stats';

export interface HeroSeason {
  games: number;
  won: number;
  lost: number;
  averages: Record<string, number>;
  rows: Comparison[];
}

export interface HeroLine {
  hero: string;
  // Who the averages are compared with
  others: string;
  seasons: Record<string, HeroSeason>;
}

export interface Stats {
  profile: Profile | null;
  // Heroes with a finished hero page, most games first
  heroes: HeroLine[];
  matches: MatchStats[];
  // Including unranked and unfinished ones
  hasMatches: boolean;
  // Of every hero in the game
  roles: Record<string, string>;
  // Statistics of other players at the player's rank in each role, and who they are, such as 'Emerald players'
  typical: Record<string, { baseline: Baseline, others: string }>;
}

// The recordings are large, and the window loads the stats each time a page opens
let known: { change: string | null } & Pick<Stats, 'matches' | 'hasMatches'> | undefined;

async function loadPlayed(heroes: string[], mapModes: Record<string, string>) {
  const change = matchesChange();

  if (!known || known.change !== change) {
    const records = await loadMatches();

    known = { change, hasMatches: records.length > 0, matches: matchStats(records, heroes, mapModes) };
  }

  return known;
}

export async function loadStats(): Promise<Stats> {
  const profile = loadProfile();
  const format = profile?.format || '5v5';
  // 6v6 Open Queue has one rank for every role
  const ranks = kRankRoles.map(role => rankOf(profile, format === '6v6' ? 'Open Queue' : role) || '');
  const [{ traits, mapModes }, ...baselines] =
    await Promise.all([loadHeroes(), ...ranks.map(rank => loadBaseline(format, rank))]);
  const { matches, hasMatches } = await loadPlayed(Object.keys(traits), mapModes);
  const games = (line: HeroLine) => Object.values(line.seasons).reduce((sum, season) => sum + season.games, 0);

  const typical = Object.fromEntries(kRankRoles.map((role, i) =>
    [role, { baseline: baselines[i], others: ranks[i] ? `${ranks[i]} players` : 'players of all ranks' }]));

  return {
    profile, typical,
    roles: Object.fromEntries(Object.entries(traits).map(([hero, { role }]) => [hero, role])),
    hasMatches, matches,
    heroes: Object.entries(profile?.stats || {}).filter(([hero]) => traits[hero]).map(([hero, seasons]) => {
      const { role } = traits[hero];
      const { baseline, others } = typical[role];

      return {
        hero, others,
        seasons: Object.fromEntries(Object.entries(seasons).map(([season, stat]) =>
          [season, { ...stat, rows: compareHero(stat, baseline.heroes[hero]?.per10, role) }]))
      };
    }).sort((a, b) => games(b) - games(a))
  };
}
