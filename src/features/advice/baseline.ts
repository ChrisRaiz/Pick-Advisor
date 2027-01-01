import { slug } from '../../lib/art';
import { kTiers } from '../profile/ranks';
import type { Baseline } from './predict';
import type { HeroTraits } from './traits';
import type { Perk } from './perks';

// The same at every rank and in every format. Shipped with the app.
interface HeroesFile {
  traits: Record<string, HeroTraits>;
  perks: Record<string, Perk[]>;
  // Such as high_ground, by map
  mapFeatures: Record<string, string[]>;
  // Such as Escort, by map
  mapModes: Record<string, string>;
}

async function load<T>(path: string): Promise<T> {
  const response = await fetch(path);

  if (!response.ok) {
    throw new Error(`Could not load ${path}: ${response.status}`);
  }

  return response.json();
}

export const loadHeroes = () => load<HeroesFile>('data/heroes.json');

// Each rank has a file of its own, since a player needs at most three of them
export const loadBaseline = (format: '5v5' | '6v6', rank: string) =>
  load<Baseline>(`data/${format}/${kTiers.some(tier => rank?.startsWith(tier)) ? slug(rank) : 'all-ranks'}.json`);
