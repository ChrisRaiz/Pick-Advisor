import type { HeroStat } from '../profile/profile';
import { inSeasonOrder, rankValue, seasonLabel } from '../profile/ranks';
import type { RankHistory } from '../profile/ranks';

export interface Comparison {
  name: string;
  // Both per 10 minutes
  yours: number;
  typical: number;
  // Percent better than typical, below 0 for worse
  better: number;
}

export interface Finding extends Comparison {
  hero: string;
  games: number;
}

const kCompared: Record<string, string[]> = {
  Tank: ['Eliminations', 'Deaths', 'Hero Damage Done', 'Damage Mitigated'],
  Damage: ['Eliminations', 'Deaths', 'Assists', 'Hero Damage Done'],
  Support: ['Eliminations', 'Deaths', 'Assists', 'Hero Damage Done', 'Healing Done']
};
const kLessIsBetter = 'Deaths';
// Fewer games move too much by chance
export const kFewestGames = 10;
// Smaller differences aren't worth pointing out
const kNotable = 10;
const kMostFindings = 3;

// A hero's averages next to those of the player's rank
export function compareHero(
  { averages }: Pick<HeroStat, 'averages'>, typical: Record<string, number> | undefined, role: string
): Comparison[] {
  return (kCompared[role] || []).filter(name => name in averages && typical?.[name]).map(name => {
    const more = Math.round((averages[name] / typical[name] - 1) * 100);

    return { name, yours: averages[name], typical: typical[name], better: name === kLessIsBetter ? 0 - more : more };
  });
}

// What stands out most across all heroes
export function findings(heroes: { hero: string, games: number, rows: Comparison[] }[]) {
  const all: Finding[] = heroes.filter(({ games }) => games >= kFewestGames)
    .flatMap(({ hero, games, rows }) => rows.map(row => ({ ...row, hero, games })));
  const pick = (sign: 1 | -1) => all.filter(({ better }) => better * sign >= kNotable)
    .sort((a, b) => (b.better - a.better) * sign).slice(0, kMostFindings);

  return { strengths: pick(1), toImprove: pick(-1) };
}

export type RankRow = { season: string } & Record<string, number | string>;

// The rank each season ended with, by role, as places among all ranks
export const rankRows = (history: RankHistory): RankRow[] =>
  Object.keys(history).sort(inSeasonOrder).map(season => {
    const row: RankRow = { season: seasonLabel(season) };

    Object.entries(history[season]).forEach(([role, { final }]) => {
      const value = rankValue(final);

      if (value !== undefined) {
        row[role] = value;
      }
    });

    return row;
  }).filter(row => Object.keys(row).length > 1);

const kWords: Record<string, [more: string, less: string, what: string]> = {
  'Eliminations': ['more', 'fewer', 'eliminations'],
  'Deaths': ['more', 'fewer', 'deaths'],
  'Assists': ['more', 'fewer', 'assists'],
  'Hero Damage Done': ['more', 'less', 'damage'],
  'Healing Done': ['more', 'less', 'healing'],
  'Damage Mitigated': ['more', 'less', 'damage blocked']
};

export function findingText({ name, better }: Pick<Comparison, 'name' | 'better'>): string {
  const [more, less, what] = kWords[name];

  return `${Math.abs(better)}% ${(better > 0) === (name !== kLessIsBetter) ? more : less} ${what}`;
}

// The season to judge a hero by
export function shownSeason(seasons: Record<string, { games: number }>): string {
  const newest = Object.keys(seasons).sort(inSeasonOrder).reverse();

  return newest.find(season => seasons[season].games >= kFewestGames) || newest[0];
}
