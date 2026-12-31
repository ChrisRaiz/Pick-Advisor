import type { Colour } from '../../lib/picture';

export interface Emblem {
  division: number;
  // The average of the emblem, which tells the tiers apart
  colour: Colour;
}

// By role. Past seasons show the rank they ended with, and this one the rank so far.
export type SeasonEmblems = Record<string, { final?: Emblem, high?: Emblem }>;

// shortcut: the only tier whose emblem was confirmed, so the player names the others once. Add them
// when seen.
const kTierColours: Record<string, Colour> = { Emerald: [72, 202, 152] };
// The same emblem differed by up to 24, and the two that were seen by 80 or more
const kFurthest = 45;

export const sameEmblem = (a: Colour, b: Colour) =>
  Math.hypot(...a.map((value, i) => value - b[i])) < kFurthest;

export const tierOf = (colour: Colour) =>
  Object.keys(kTierColours).find(tier => sameEmblem(kTierColours[tier], colour));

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
