import type { Baseline } from '../advice/predict';
import { predict } from '../advice/predict';
import type { HeroResult } from '../advice/tailoring';
import type { HeroTraits } from '../advice/traits';
import type { Weights } from '../advice/weights';
import type { MatchRecord } from '../match-log/match-log';
import { heroMinutes } from '../profile/play-time';
import { liveMatch, named } from './live-match';

interface Statistics {
  // The one for the player's rank in a role
  baselineOf: (role: string) => Baseline;
  traits: Record<string, HeroTraits>;
  mapModes: Record<string, string>;
  weights: Weights;
}

const kDayMs = 86400000;

// What finished ranked matches say about the player, one result for each hero they used
export function matchResults(matches: MatchRecord[], { baselineOf, traits, mapModes, weights }: Statistics, now: number): HeroResult[] {
  const { halfAfterDays, swappedTo, fewestMinutes } = weights.learning;
  const names = Object.keys(traits);

  return matches.flatMap(match => {
    const last = (name: string) => match.entries.filter(entry => entry.name === name && entry.value).pop()?.value;
    const outcome = last('match_outcome');

    if (match.endedAt === null || last('game_type') !== 'RANKED' || !['victory', 'defeat'].includes(outcome)) {
      return [];
    }

    const { map, allies, enemies, heroes } = named(liveMatch(match), names);
    const mode = mapModes[map];
    const played = Object.entries(heroMinutes(match, names)).filter(([, minutes]) => minutes >= fewestMinutes);
    const total = played.reduce((sum, [, minutes]) => sum + minutes, 0);
    const age = 0.5 ** ((now - match.startedAt) / kDayMs / halfAfterDays);

    return played.map(([hero, minutes]) => ({
      hero, map, mode, enemies, won: outcome === 'victory',
      // What anyone at this rank could expect, so that only the player's own part is learned
      expected: predict({ hero, map, mode, allies, enemies }, {
        baseline: baselineOf(traits[hero].role), tailoring: { effects: {}, experience: {}, matches: 0 }, traits, weights, newHeroPenalty: false
      }).chance,
      weight: minutes / total * age * (hero === heroes[0].hero ? 1 : swappedTo)
    }));
  });
}
