// Every number here is a starting guess, in win-chance points unless noted.
// Replace them once they can be tested against recorded matches.
export const kWeights = {
  // How much of each measured effect to trust (0 to 1)
  // modeAverage is for a map without statistics, where its mode's average stands in.
  trust: { otherPlayers: 0.5, map: 1, modeAverage: 0.5, matchups: 0.2, synergies: 0.3 },
  // The most each factor can move the win chance
  limit: { map: 6, matchups: 8, synergies: 4, tailoring: 15 },
  // Matches at which a player's own results count for half
  halfTrustMatches: 40,
  // How much a match in career totals counts next to a recorded one (0 to 1)
  careerTrust: 0.5,
  // How a player's results are divided between general skill, the hero, and the hero in a
  // mode and on a map.
  // These add up to 1, so together they reach half trust at halfTrustMatches.
  tailoringShare: { overall: 0.3, hero: 0.35, mode: 0.2, map: 0.15 },
  // Matches against one enemy hero at which that matchup counts for half
  matchupHalfTrustMatches: 150,
  learning: {
    // A match this old counts for half
    halfAfterDays: 180,
    // How much a hero counts that the player swapped to, since most swaps happen while losing (0 to 1)
    swappedTo: 0.5,
    // Less time than this on a hero says nothing
    fewestMinutes: 1
  },
  newHero: {
    pointsPerDifficulty: 1,
    rarePoints: 1,
    // Pick rate, in percent
    rareBelow: 4,
    // How many matches an all-time hour counts for, as experience
    matchesPerHour: 5,
    // Without setup answers, the penalty waits for this many recorded matches
    minMatches: 20
  },
  swap: {
    minNetGain: 3,
    // How long a match usually takes, and what may always be left of it
    usualMatchSeconds: 840,
    fewestSecondsLeft: 120,
    ultimate: 1.5,
    ultimateSeconds: 120,
    perks: 2,
    perksSeconds: 480,
    // Each swap already made this match
    perPreviousSwap: 1,
    // A swap needs this long to pay off in full
    fullValueSeconds: 300,
    overSwappingSwaps: 3,
    overSwappingSecondsPerHero: 150
  }
};

export type Weights = typeof kWeights;
