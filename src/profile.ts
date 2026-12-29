import type { Baseline } from './predict';
import type { HeroResult } from './tailoring';
import type { Weights } from './weights';

export const kRanks = [
  'Bronze', 'Silver', 'Gold', 'Platinum', 'Emerald', 'Diamond', 'Master', 'Grandmaster+'
];

// 5v5 has a rank for each role, and 6v6 Open Queue has one of its own
export const kLadders = ['Tank', 'Damage', 'Support', 'Open Queue'];

export type Career = Record<string, { games: number, wins: number }>;

// The player's setup answers. They stay on this PC.
export interface Profile {
  format: '5v5' | '6v6';
  // By ladder. Unknown ones are left out.
  ranks: Record<string, string>;
  // Heroes they play
  heroes: string[];
  // Ranked totals, typed by the player
  career: Career;
  // Matches recorded before this are already part of the career totals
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

// Career totals as results to learn from. They don't say which map or enemies.
export function careerResults(career: Career, baseline: Baseline, weights: Weights): HeroResult[] {
  const results: HeroResult[] = [];

  Object.entries(career).forEach(([hero, { games, wins }]) => {
    const expected = baseline.heroes[hero] ? baseline.heroes[hero].win : 50;
    const result = (won: boolean, count: number) =>
      ({ hero, enemies: [], won, expected, weight: count * weights.careerTrust });

    results.push(result(true, wins), result(false, games - wins));
  });

  return results;
}
