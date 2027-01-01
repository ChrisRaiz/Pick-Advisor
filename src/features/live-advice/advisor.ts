import { loadBaseline, loadHeroes } from '../advice/baseline';
import { matchSituations, suggestPerks } from '../advice/perks';
import type { Context } from '../advice/predict';
import { buildTailoring } from '../advice/tailoring';
import { kWeights } from '../advice/weights';
import type { MatchRecord } from '../match-log/match-log';
import { hoursNow } from '../profile/play-time';
import { careerResults, careerWithout } from '../profile/profile';
import type { Profile } from '../profile/profile';
import { kRankRoles, rankOf } from '../profile/ranks';
import { usualHeroes } from './advise';
import { matchResults } from './learn';
import type { LiveMatch } from './live-match';

export type Advisor = Awaited<ReturnType<typeof loadAdvisor>>;

// Everything the advice is based on: the statistics at the player's rank, and what's known about the player
export async function loadAdvisor(profile: Profile | null, matches: MatchRecord[], now: number) {
  const format = profile?.format || '5v5';
  // 6v6 Open Queue has one rank for every role
  const ranks = kRankRoles.map(role => rankOf(profile, format === '6v6' ? 'Open Queue' : role) || '');
  const [{ traits, mapModes, mapFeatures, perks }, ...baselines] =
    await Promise.all([loadHeroes(), ...ranks.map(rank => loadBaseline(format, rank))]);
  const baselineOf = (role: string) => baselines[kRankRoles.indexOf(role)];
  const results = (isWanted: (match: MatchRecord) => boolean) =>
    matchResults(matches.filter(isWanted), { baselineOf, traits, mapModes, weights: kWeights }, now);
  const savedAt = profile?.savedAt || 0;
  const career = Object.entries(careerWithout(profile?.career || {}, results(({ startedAt }) => startedAt < savedAt)))
    .filter(([hero]) => traits[hero]);
  const played = results(() => true);
  const known = kRankRoles.flatMap(role => careerResults(
    Object.fromEntries(career.filter(([hero]) => traits[hero].role === role)), baselineOf(role), kWeights
  ));
  const tailoring = buildTailoring([...known, ...played], kWeights, (profile?.heroes || []).filter(hero => traits[hero]));
  const shared = {
    tailoring, traits, weights: kWeights, hours: hoursNow(profile, matches, Object.keys(traits)),
    newHeroPenalty: !!profile?.heroes.length || tailoring.matches >= kWeights.newHero.minMatches
  };
  const contexts = Object.fromEntries(kRankRoles.map((role): [string, Context] => [role, { ...shared, baseline: baselineOf(role) }]));
  const usual = usualHeroes(contexts.Damage)[0]?.hero;

  return {
    heroes: Object.keys(traits), modes: mapModes, hasHeroes: !!usual,
    roles: Object.fromEntries(Object.entries(traits).map(([hero, { role }]) => [hero, role])),
    // For the role the player has in this match, or uses most
    contextOf: ({ heroes }: LiveMatch) => contexts[traits[heroes[heroes.length - 1]?.hero ?? usual]?.role ?? 'Damage'],
    perksOf: ({ map, heroes, allies, enemies }: LiveMatch) => {
      const hero = heroes[heroes.length - 1]?.hero;

      return hero ? suggestPerks(perks[hero], matchSituations({ map, hero, allies, enemies }, traits, mapFeatures)) : [];
    }
  };
}
