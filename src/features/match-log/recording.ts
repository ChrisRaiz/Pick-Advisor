import type { MatchRecord } from './match-log';
import { mapName } from '../../lib/maps';

const kNameFields = ['player_name', 'attacker', 'victim', 'supporter', 'revived'];

// The player list and the kill feed may write the same name differently
const nameKey = (name: string) => name.split('#')[0].toLowerCase();

// The value of the last entry with this name
const latest = (match: MatchRecord, name: string) =>
  match.entries.filter(e => e.name === name).pop()?.value;

export const mapOf = (match: MatchRecord) => mapName(latest(match, 'map'));

// Everything recorded, without player names, so the file is safe to hand to someone else
export function recordingFile(matches: MatchRecord[]) {
  const labels = new Map<string, string>();

  for (const { entries } of matches) for (const { value } of entries) {
    if (value?.is_local && value.player_name) {
      labels.set(nameKey(value.player_name), 'Me');
    }
  }

  let others = 0;
  const hideNames = (key: string, value: any) => {
    if (key === 'value' && typeof value === 'string' && /^[{[]/.test(value)) {
      // Data the recorder couldn't decode may contain names
      return 'unreadable';
    }
    if (!kNameFields.includes(key) || !value) {
      return value;
    }
    const name = nameKey(value);

    if (!labels.has(name)) {
      labels.set(name, `Player ${++others}`);
    }
    return labels.get(name);
  };

  const newest = Math.max(...matches.map(m => m.startedAt));

  return {
    name: `matches-${new Date(newest).toISOString().slice(0, 19).replace(/:/g, '-')}.json`,
    content: JSON.stringify(
      { matches: matches.map(m => ({ mapName: mapOf(m), ...m })) }, hideNames, 1
    )
  };
}
