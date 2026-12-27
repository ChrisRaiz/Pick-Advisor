export interface HeroTraits {
  role: string;
  // Main aim type first
  aimTypes: string[];
  // 1 to 5
  aimDemand: number;
  difficulty: number;
  mobility: number;
  range: 'short' | 'mid' | 'long';
  playstyle: 'brawl' | 'dive' | 'poke';
  // Has a barrier of its own
  barrier: boolean;
  crowdControl: boolean;
}

const kRanges = ['short', 'mid', 'long'];

function aimDifference(a: string[], b: string[]) {
  if (a[0] === b[0]) {
    return 0;
  }

  return a.includes(b[0]) || b.includes(a[0]) ? 0.25 : 0.5;
}

// 1 means the same demands on the player, 0 means nothing in common
export function similarity(a: HeroTraits, b: HeroTraits): number {
  const difference =
    2 * Math.abs(a.aimDemand - b.aimDemand) / 4 +
    Math.abs(a.difficulty - b.difficulty) / 4 +
    0.5 * Math.abs(a.mobility - b.mobility) / 4 +
    Math.abs(kRanges.indexOf(a.range) - kRanges.indexOf(b.range)) / 2 +
    aimDifference(a.aimTypes, b.aimTypes);

  return 1 - difference / 5;
}
