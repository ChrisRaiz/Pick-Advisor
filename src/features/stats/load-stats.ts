import { loadBaseline } from '../advice/baseline';
import { loadMatches } from '../match-log/match-store';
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
  // Who the averages are compared with, such as 'Emerald players'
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
}

export async function loadStats(): Promise<Stats> {
  const profile = loadProfile();
  const format = profile?.format || '5v5';
  // 6v6 Open Queue has one rank for every role
  const ranks = kRankRoles.map(role => rankOf(profile, format === '6v6' ? 'Open Queue' : role) || '');
  const [records, ...baselines] = await Promise.all([loadMatches(), ...ranks.map(rank => loadBaseline(format, rank))]);
  const { traits, mapModes } = baselines[0];
  const games = (line: HeroLine) => Object.values(line.seasons).reduce((sum, season) => sum + season.games, 0);

  return {
    profile,
    roles: Object.fromEntries(Object.entries(traits).map(([hero, { role }]) => [hero, role])),
    hasMatches: records.length > 0,
    matches: matchStats(records, Object.keys(traits), mapModes),
    heroes: Object.entries(profile?.stats || {}).filter(([hero]) => traits[hero]).map(([hero, seasons]) => {
      const { role } = traits[hero];
      const at = kRankRoles.indexOf(role);
      const typical = baselines[at].baseline.heroes[hero]?.per10;

      return {
        hero, others: ranks[at] ? `${ranks[at]} players` : 'players of all ranks',
        seasons: Object.fromEntries(Object.entries(seasons).map(([season, stat]) =>
          [season, { ...stat, rows: compareHero(stat, typical, role) }]))
      };
    }).sort((a, b) => games(b) - games(a))
  };
}
