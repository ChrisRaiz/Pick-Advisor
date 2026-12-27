import type { Weights } from './weights';

export interface SwapSituation {
  // Win chance of the new hero minus the current one, in points
  gain: number;
  secondsOnHero: number;
  secondsLeft: number;
  matchSeconds: number;
  swapsSoFar: number;
  // Heroes used earlier in the match keep their perks
  playedBefore: boolean;
}

// Overwolf doesn't report ultimate charge or perks, so both are estimated from time on the hero
export function swapValue(s: SwapSituation, weights: Weights) {
  const w = weights.swap;
  const upTo = (seconds: number, full: number) => Math.min(1, seconds / full);

  const costs = [
    { factor: 'ultimate', points: w.ultimate * upTo(s.secondsOnHero, w.ultimateSeconds) },
    {
      factor: 'perks',
      points: w.perks * upTo(s.secondsOnHero, w.perksSeconds) * (s.playedBefore ? 0.5 : 1)
    },
    { factor: 'previousSwaps', points: w.perPreviousSwap * s.swapsSoFar }
  ];
  const net = s.gain * upTo(s.secondsLeft, w.fullValueSeconds) -
    costs.reduce((total, c) => total + c.points, 0);

  return {
    net,
    costs,
    suggest: net >= w.minNetGain,
    overSwapping: s.swapsSoFar >= w.overSwappingSwaps &&
      s.matchSeconds / (s.swapsSoFar + 1) < w.overSwappingSecondsPerHero
  };
}
