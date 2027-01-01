import type { MatchRecord } from '../match-log/match-log';
import { mapName } from '../../lib/maps';
import { closestName } from '../../lib/screen-text';

export interface LiveMatch {
  stage: 'waiting' | 'vote' | 'playing' | 'over';
  // When the match began
  startedAt: number;
  isRoleQueue: boolean;
  mapOptions: string[];
  bans: string[];
  map?: string;
  allies: string[];
  // Only those seen so far
  enemies: string[];
  // Every hero the player picked, in order, with the milliseconds into the match. The last one is the current one.
  heroes: { hero: string, from: number }[];
}

export const kWaiting: LiveMatch = {
  stage: 'waiting', startedAt: 0, isRoleQueue: false, mapOptions: [], bans: [], allies: [], enemies: [], heroes: []
};

// What the advice needs to know about a match. Heroes are named as the game data names them, see named().
export function liveMatch(record: MatchRecord | null): LiveMatch {
  if (!record) {
    return kWaiting;
  }

  const { startedAt, endedAt, entries } = record;
  const last = (name: string) => entries.filter(entry => entry.name === name).pop()?.value;
  const players = new Map<string, { hero: string, isAlly: boolean }>();
  const heroes: LiveMatch['heroes'] = [];

  entries.filter(({ name, value }) => name.startsWith('roster_') && value).forEach(({ t, name, value }) => {
    const hero = value.hero_name;

    // Heroes are hidden at first, and for a moment between rounds
    if (!hero || hero === 'UNKNOWN') {
      return;
    }

    if (!value.is_local) {
      players.set(name, { hero, isAlly: value.is_teammate });
    } else if (heroes[heroes.length - 1]?.hero !== hero) {
      heroes.push({ hero, from: t });
    }
  });

  const team = (isAlly: boolean) => Array.from(players.values()).filter(player => player.isAlly === isAlly).map(({ hero }) => hero);

  return {
    stage: !startedAt ? 'vote' : endedAt === null ? 'playing' : 'over', startedAt,
    isRoleQueue: last('game_queue_type') === 'ROLE_QUEUE',
    mapOptions: last('map_options') || [], bans: last('bans') || [], map: mapName(last('map')),
    allies: team(true), enemies: team(false), heroes
  };
}

// With heroes named as in the statistics. Unknown ones are left out.
export function named(live: LiveMatch, names: string[]): LiveMatch {
  const known = (heroes: string[]) => heroes.map(hero => closestName(hero, names)).filter(Boolean);

  return {
    ...live, allies: known(live.allies), enemies: known(live.enemies),
    heroes: live.heroes.map(({ hero, from }) => ({ hero: closestName(hero, names), from })).filter(({ hero }) => hero)
  };
}
