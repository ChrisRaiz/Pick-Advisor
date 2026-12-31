import { kTierColours } from '../career-import/emblems';

// The colour of a rank such as 'Emerald 4' or 'Grandmaster+'
export function tierColour(rank: string | undefined): string | undefined {
  const colour = kTierColours[rank?.split(/[ +]/)[0]];

  return colour && `rgb(${colour.join(' ')})`;
}
