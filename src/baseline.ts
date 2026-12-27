import type { Baseline } from './predict';
import type { HeroTraits } from './traits';
import type { Perk } from './perks';

const kAnyRank = 'All Ranks';

// Made by scripts/prepare-data.mjs and shipped with the app
interface BaselineFile {
  traits: Record<string, HeroTraits>;
  perks: Record<string, Perk[]>;
  // Such as high_ground, by map
  mapFeatures: Record<string, string[]>;
  // Such as Escort, by map
  mapModes: Record<string, string>;
  ranks: Record<string, Baseline>;
}

export async function loadBaseline(format: '5v5' | '6v6', rank: string) {
  const path = `data/baseline-${format}.json`;
  const response = await fetch(path);

  if (!response.ok) {
    throw new Error(`Could not load ${path}: ${response.status}`);
  }

  const { ranks, ...rest }: BaselineFile = await response.json();

  return { ...rest, baseline: ranks[rank] || ranks[kAnyRank] };
}
