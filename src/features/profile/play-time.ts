import type { MatchRecord } from '../match-log/match-log';
import type { Profile } from './profile';
import { closestName } from '../../lib/screen-text';

// Minutes the player spent on each hero in one match
export function heroMinutes(match: MatchRecord, heroes: string[]): Record<string, number> {
  const minutes: Record<string, number> = {};
  const { entries, startedAt, endedAt } = match;
  const end = endedAt === null ? Math.max(0, ...entries.map(({ t }) => t)) : endedAt - startedAt;
  const own = entries.filter(({ name, value }) => name.startsWith('roster_') && value?.is_local);

  own.forEach(({ t, value }, i) => {
    const hero = closestName(value.hero_name || '', heroes);
    const until = Math.min(end, i + 1 < own.length ? own[i + 1].t : end);

    if (hero && until > t) {
      minutes[hero] = (minutes[hero] || 0) + (until - t) / 60000;
    }
  });

  return minutes;
}

// Hours on each hero: the imported ones plus every match recorded since. A new import replaces both,
// which also picks up matches played while the app was closed.
export function hoursNow(
  profile: Profile | null, matches: MatchRecord[], heroes: string[]
): Record<string, number> {
  const imported = profile?.hours;
  const hours = { ...imported };
  // Imports from before the time was kept only have the time of saving
  const since = imported ? profile.hoursAt ?? profile.savedAt : 0;

  matches.filter(({ startedAt }) => startedAt >= since).forEach(match => {
    Object.entries(heroMinutes(match, heroes)).forEach(([hero, minutes]) => {
      hours[hero] = (hours[hero] || 0) + minutes / 60;
    });
  });

  return hours;
}
