import type { MatchRecord } from '../match-log/match-log';
import { mapOf } from '../match-log/recording';
import { heroMinutes } from '../profile/play-time';

// The player's own numbers in one ranked match
export interface MatchStats {
  startedAt: number;
  // Left out when unknown
  map?: string;
  mode?: string;
  result?: 'victory' | 'defeat' | 'draw';
  // The one played longest, and all of them
  hero: string;
  heroes: string[];
  minutes: number;
  kills: number;
  deaths: number;
  assists: number;
  // Left out for an imported match without them
  damage?: number;
  healing?: number;
  mitigation?: number;
  // From each hero's page in the match report, written like the game does
  heroStats?: Record<string, { minutes: number, stats: Record<string, string> }>;
}

export interface Group {
  name: string;
  matches: number;
  // Percent, without draws
  winRate?: number;
  // Per 10 minutes, left out when unknown
  damage?: number;
}

// Before each round the players can't fight yet.
// shortcut: only checked against the game on a Control map, where it was a second off. Check the other modes.
const kSetupMs = 40000;

// Minutes spent playing rounds, or nothing if none were recorded
function roundMinutes({ entries, startedAt, endedAt }: MatchRecord): number {
  const ends = entries.filter(({ name }) => name === 'round_end').map(({ t }) => t);

  return entries.filter(({ name }) => name === 'round_start').reduce((sum, { t }) =>
    sum + Math.max(0, (ends.find(end => end > t) ?? endedAt - startedAt) - t - kSetupMs), 0) / 60000;
}

// Every finished ranked match, oldest first. The game counts each number over the whole match.
export function matchStats(matches: MatchRecord[], heroes: string[], mapModes: Record<string, string>): MatchStats[] {
  return matches.flatMap(match => {
    const last = (isWanted: (entry: MatchRecord['entries'][number]) => boolean) =>
      match.entries.filter(entry => entry.value && isWanted(entry)).pop()?.value;
    const own = last(({ name, value }) => name.startsWith('roster_') && value.is_local);
    const minutes = Object.entries(heroMinutes(match, heroes)).sort(([, a], [, b]) => b - a);

    if (match.endedAt === null || last(({ name }) => name === 'game_type') !== 'RANKED' || !minutes.length) {
      return [];
    }

    const map = mapOf(match);
    const played = minutes.map(([hero]) => hero);
    const shown = match.entries.filter(({ name, value }) => name.startsWith('roster_') && value?.is_local && value.hero_stats)
      .map(({ value }) => value).filter(({ hero_name: hero }) => played.includes(hero));

    return [{
      startedAt: match.startedAt, map, mode: mapModes[map], hero: played[0], heroes: played,
      result: last(({ name }) => name === 'match_outcome'),
      minutes: roundMinutes(match) || minutes.reduce((sum, [, count]) => sum + count, 0),
      kills: own.kills, deaths: own.deaths, assists: own.assists, damage: own.damage, healing: own.healed,
      mitigation: own.mitigated,
      ...(shown.length ? { heroStats: Object.fromEntries(shown.map(({ hero_name: hero, hero_stats: stats }) =>
        [hero, { minutes: heroMinutes(match, heroes)[hero], stats }])) } : {})
    }];
  });
}

export function timeOfDay({ startedAt }: Pick<MatchStats, 'startedAt'>): string {
  const hour = new Date(startedAt).getHours();

  return hour < 5 || hour >= 22 ? 'Night' : hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : 'Evening';
}

// Matches by map, mode or anything else, best first. Groups with fewer matches than this say too little.
export function groupMatches(
  matches: MatchStats[], keyOf: (match: MatchStats) => string | undefined, fewest: number
): Group[] {
  const groups = new Map<string, MatchStats[]>();

  matches.forEach(match => {
    const key = keyOf(match);

    if (key) {
      groups.set(key, [...(groups.get(key) || []), match]);
    }
  });

  return Array.from(groups).filter(([, all]) => all.length >= fewest).map(([name, all]) => {
    const won = all.filter(({ result }) => result === 'victory').length;
    const decided = won + all.filter(({ result }) => result === 'defeat').length;
    const counted = all.filter(({ damage }) => damage !== undefined);
    const sum = (key: 'damage' | 'minutes') => counted.reduce((total, match) => total + match[key], 0);

    return {
      name, matches: all.length, winRate: decided ? Math.round(won / decided * 100) : undefined,
      damage: counted.length ? Math.round(sum('damage') / sum('minutes') * 10) : undefined
    };
  }).sort((a, b) => (b.winRate ?? -1) - (a.winRate ?? -1));
}
