import type { Weights } from './weights';

// One hero a player used in one match
export interface HeroResult {
  hero: string;
  // Left out when unknown, as in career totals
  map?: string;
  // Such as Escort, left out when unknown
  mode?: string;
  enemies: string[];
  won: boolean;
  // The baseline's win chance for this match, so only what differs from it is learned
  expected: number;
  // 0 to 1: share of the match on this hero, reduced for old matches and swapped-to heroes.
  // Career totals hold many matches in one result, so theirs is larger.
  weight: number;
}

export interface Tailoring {
  // Points by key: '' is overall, then hero, hero@mode, hero|map and hero>enemy
  effects: Record<string, number>;
  // Weighted matches on each hero
  experience: Record<string, number>;
  matches: number;
}

export const kOverall = '';
export const modeKey = (hero: string, mode: string) => `${hero}@${mode}`;
export const mapKey = (hero: string, map: string) => `${hero}|${map}`;
export const matchupKey = (hero: string, enemy: string) => `${hero}>${enemy}`;

const kSweeps = 100;

// Solves every level together, so the same matches are never counted once per level.
export function buildTailoring(
  results: HeroResult[],
  weights: Weights,
  knownHeroes: string[] = []
): Tailoring {
  const half = weights.halfTrustMatches;
  const share = weights.tailoringShare;
  const experience: Record<string, number> = {};
  const groups = new Map<string, { halfTrust: number, members: number[], total: number }>();
  const unexplained = results.map(r => (r.won ? 100 : 0) - r.expected);

  const addTo = (key: string, halfTrust: number, index: number) => {
    const group = groups.get(key) || { halfTrust, members: [], total: 0 };
    group.members.push(index);
    group.total += results[index].weight;
    groups.set(key, group);
  };

  results.forEach((r, i) => {
    experience[r.hero] = (experience[r.hero] || 0) + r.weight;
    addTo(kOverall, half / share.overall, i);
    addTo(r.hero, half / share.hero, i);
    if (r.mode) {
      addTo(modeKey(r.hero, r.mode), half / share.mode, i);
    }
    if (r.map) {
      addTo(mapKey(r.hero, r.map), half / share.map, i);
    }
    r.enemies.forEach(e => addTo(matchupKey(r.hero, e), weights.matchupHalfTrustMatches, i));
  });

  const effects: Record<string, number> = {};

  for (let sweep = 0; sweep < kSweeps; sweep++) {
    groups.forEach((group, key) => {
      const before = effects[key] || 0;
      const sum = group.members.reduce(
        (total, i) => total + results[i].weight * (unexplained[i] + before), 0
      );

      effects[key] = sum / (group.total + group.halfTrust);
      group.members.forEach(i => { unexplained[i] += before - effects[key]; });
    });
  }

  knownHeroes.forEach(hero => {
    experience[hero] = Math.max(experience[hero] || 0, half);
  });

  return { effects, experience, matches: results.reduce((total, r) => total + r.weight, 0) };
}
