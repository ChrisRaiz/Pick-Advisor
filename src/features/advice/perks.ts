import type { HeroTraits } from './traits';
import type { MatchState } from './predict';

export interface Perk {
  perk: string;
  level: 'minor' | 'major';
  // The one to take when nothing in the match favours the other
  default: boolean;
  // Situations from matchSituations() that favour this perk
  situations: string[];
  effect: string;
  when: string;
}

const kFliers = ['Pharah', 'Echo', 'Jetpack Cat'];

// Heroes needed before a team counts as having a style. Two divers already threaten a backline.
const kStyles = { dive: 2, brawl: 3, poke: 3 };
const kCrowdControlHeroes = 3;

export function matchSituations(
  { map, hero, allies, enemies }: MatchState,
  traits: Record<string, HeroTraits>,
  mapFeatures: Record<string, string[]>
): string[] {
  const known = (heroes: string[]) => heroes.map(h => traits[h]).filter(Boolean);
  const theirs = known(enemies);
  const ours = known([hero, ...allies]);
  const styles = (team: HeroTraits[], prefix: string) => Object.entries(kStyles)
    .filter(([style, needed]) => team.filter(t => t.playstyle === style).length >= needed)
    .map(([style]) => prefix + style);

  return [
    ...styles(theirs, 'vs_'),
    ...styles(ours, 'with_'),
    ...(theirs.some(t => t.role === 'Tank' && t.barrier) ? ['vs_barriers'] : []),
    ...(theirs.filter(t => t.crowdControl).length >= kCrowdControlHeroes ? ['vs_cc'] : []),
    ...(enemies.some(h => kFliers.includes(h)) ? ['vs_fliers'] : []),
    ...(mapFeatures[map] || [])
  ];
}

// One suggestion for each perk level, with the situations behind it
export function suggestPerks(perks: Perk[] = [], situations: string[]) {
  return ['minor', 'major']
    .map(level => perks.filter(p => p.level === level))
    .filter(choices => choices.length > 1)
    .map(choices => choices
      .map(p => ({ ...p, because: p.situations.filter(s => situations.includes(s)) }))
      .sort((a, b) => b.because.length - a.because.length || Number(b.default) - Number(a.default))[0]
    );
}
