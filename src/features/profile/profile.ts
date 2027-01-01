import type { Baseline } from '../advice/predict';
import type { HeroResult } from '../advice/tailoring';
import type { Weights } from '../advice/weights';
import type { RankHistory } from './ranks';

// 5v5 has a rank for each role, and 6v6 Open Queue has one of its own
export const kLadders = ['Tank', 'Damage', 'Support', 'Open Queue'];

export type Career = Record<string, { games: number, wins: number }>;

// One hero in one season
export interface HeroStat {
  minutes: number;
  games: number;
  won: number;
  lost: number;
  // Per 10 minutes by stat, in seconds for times. Accuracies are percentages of the whole season.
  averages: Record<string, number>;
}

export type SeasonStats = Record<string, Record<string, HeroStat>>;

// The player's setup answers. They stay on this PC.
export interface Profile {
  format: '5v5' | '6v6';
  // By ladder, such as 'Emerald 4'. The 5v5 ones are in seasonRanks, except in older setups, which have only a tier.
  ranks: Record<string, string>;
  // Heroes they play
  heroes: string[];
  // Ranked totals, typed or imported. Heroes an import showed without a win have zeros.
  career: Career;
  // All-time hours in every mode, by hero. They only show experience, not how well it goes now.
  hours?: Record<string, number>;
  // When those were imported. Later matches add to them, see play-time.ts.
  hoursAt?: number;
  // From the Statistics page, by hero and season. Not used for advice yet, until recorded matches show
  // that it helps.
  stats?: SeasonStats;
  // When those were imported, since 'current' stops being the current season
  statsAt?: number;
  // Only for the player to look back on
  seasonRanks?: RankHistory;
  // Matches from before this are already part of the career totals
  savedAt: number;
}

const kKey = 'profile';

export function parseProfile(text: string | null): Profile | null {
  try {
    const profile = JSON.parse(text);

    return profile && profile.format && Array.isArray(profile.heroes) && profile.career
      ? { ...profile, ranks: profile.ranks || {} }
      : null;
  } catch (e) {
    return null;
  }
}

export const loadProfile = () => parseProfile(localStorage.getItem(kKey));

export function saveProfile(profile: Profile) {
  localStorage.setItem(kKey, JSON.stringify(profile));
}

export const deleteProfile = () => localStorage.removeItem(kKey);

// The saved answers with imported totals in place of the earlier ones for those heroes. A zero
// only fills a gap, since the import covers two seasons and saved totals may cover more.
export function withImport(
  profile: Profile | null, career: Career, zeros: string[] = [], hours: Record<string, number> = {}
): Profile {
  const saved = profile || { format: '5v5', ranks: {}, heroes: [], career: {}, savedAt: 0 };

  const all: Career = {};

  zeros.forEach(hero => { all[hero] = { games: 0, wins: 0 }; });

  return {
    ...saved,
    heroes: Array.from(new Set([...saved.heroes, ...Object.keys(career)])),
    career: { ...all, ...saved.career, ...career },
    ...(Object.keys(hours).length ? { hours } : {})
  };
}

// Whether two sets of totals are equal, whatever order the heroes are in
export const sameCareer = (a: Career, b: Career) =>
  Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(hero =>
    b[hero] && a[hero].games === b[hero].games && a[hero].wins === b[hero].wins
  );

// What's wrong with the numbers typed for a hero, if anything
export function careerError(games: string, wins: string): string | undefined {
  // The game shows 0 games, and no wins, for heroes played only briefly
  if (['', '0'].includes(games) && !wins) {
    return undefined;
  }
  if (!games || !wins) {
    return 'fill in both games and wins, or leave both empty';
  }
  if (!/^\d+$/.test(games) || !/^\d+$/.test(wins)) {
    return 'games and wins must be whole numbers';
  }

  return Number(wins) > Number(games) ? 'there are more wins than games' : undefined;
}

// The totals without matches that are known in detail, since those also tell the map and enemies. Ones from
// before the totals began leave them as they are.
export function careerWithout(career: Career, known: HeroResult[]): Career {
  const left: Career = Object.fromEntries(Object.entries(career).map(([hero, totals]) => [hero, { ...totals }]));

  known.filter(({ hero }) => left[hero]).forEach(({ hero, won, weight }) => {
    const totals = left[hero];
    const count = Math.min(weight, won ? totals.wins : totals.games - totals.wins);

    totals.games -= count;
    totals.wins -= won ? count : 0;
  });

  return left;
}

// Career totals as results to learn from. They don't say which map or enemies.
export function careerResults(career: Career, baseline: Baseline, weights: Weights): HeroResult[] {
  const results: HeroResult[] = [];

  Object.entries(career).forEach(([hero, { games, wins }]) => {
    if (!games) {
      return;
    }

    const expected = baseline.heroes[hero] ? baseline.heroes[hero].win : 50;
    const result = (won: boolean, count: number) =>
      ({ hero, enemies: [], won, expected, weight: count * weights.careerTrust });

    results.push(result(true, wins), result(false, games - wins));
  });

  return results;
}
