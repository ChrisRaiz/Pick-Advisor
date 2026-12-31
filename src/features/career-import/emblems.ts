import type { Colour } from '../../lib/picture';

export interface Emblem {
  division: number;
  // The average of the emblem, which tells the tiers apart
  colour: Colour;
}

// By role. Past seasons show the rank they ended with, and this one the rank so far.
export type SeasonEmblems = Record<string, { final?: Emblem, high?: Emblem }>;

// Measured in the game's own list of tiers
export const kTierColours: Record<string, Colour> = {
  Bronze: [190, 112, 80],
  Silver: [176, 179, 183],
  Gold: [201, 153, 61],
  Platinum: [137, 197, 171],
  Emerald: [9, 198, 124],
  Diamond: [86, 144, 219],
  Master: [125, 211, 92],
  Grandmaster: [125, 102, 232],
  Champion: [181, 111, 230]
};
// The same emblem differed by up to 21 between pictures
const kFurthest = 45;

const distance = (a: Colour, b: Colour) => Math.hypot(...a.map((value, i) => value - b[i]));

export const sameEmblem = (a: Colour, b: Colour) => distance(a, b) < kFurthest;

export function tierOf(colour: Colour): string | undefined {
  const [closest] = Object.keys(kTierColours)
    .sort((a, b) => distance(kTierColours[a], colour) - distance(kTierColours[b], colour));

  return distance(kTierColours[closest], colour) < kFurthest ? closest : undefined;
}

export function rankText({ division, colour }: Emblem): string | undefined {
  const tier = tierOf(colour);

  return tier && `${tier} ${division}`;
}

export function sameRanks(a: SeasonEmblems, b: SeasonEmblems): boolean {
  const isIn = (part: SeasonEmblems, whole: SeasonEmblems) => Object.keys(part).every(role =>
    (['final', 'high'] as const).every(name => {
      const [one, other] = [part[role][name], whole[role]?.[name]];

      return !one || (!!other && one.division === other.division && sameEmblem(one.colour, other.colour));
    }));

  return isIn(a, b) && isIn(b, a);
}
