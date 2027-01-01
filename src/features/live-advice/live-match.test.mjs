import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MatchRecorder } from '../match-log/match-log.ts';
import { liveMatch, named } from './live-match.ts';

const player = (hero, isTeammate, isLocal = false) =>
  JSON.stringify({ hero_name: hero, hero_id: hero, hero_role: 'DAMAGE', is_teammate: isTeammate, is_local: isLocal, player_name: 'Somebody' });
const roster = (slot, ...rest) => ({ roster: { [`roster_${slot}`]: player(...rest) } });

function started(recorder = new MatchRecorder(() => {})) {
  recorder.info({ match_info: { map: '2795', game_type: 'RANKED', game_queue_type: 'ROLE_QUEUE' } }, 1000);
  recorder.event('match_start', '', 1000);

  return recorder;
}

test('nothing is going on before the first vote', () => {
  const recorder = new MatchRecorder(() => {});

  assert.equal(liveMatch(recorder.live()).stage, 'waiting');
  recorder.info({ game_info: { game_state: 'lobby' } }, 1);
  assert.equal(liveMatch(recorder.live()).stage, 'waiting');
});

test('the vote and bans show before the match, and stay known in it', () => {
  const recorder = new MatchRecorder(() => {});

  recorder.info({ screen: { map_options: ['Busan', 'Oasis', 'Ilios'], bans: null } }, 1);
  assert.equal(liveMatch(recorder.live()).stage, 'vote');
  assert.deepEqual(liveMatch(recorder.live()).mapOptions, ['Busan', 'Oasis', 'Ilios']);
  recorder.info({ screen: { bans: ['Ana'] } }, 2);

  const live = liveMatch(started(recorder).live());

  assert.equal(live.stage, 'playing');
  assert.deepEqual(live.bans, ['Ana']);
  assert.equal(live.map, 'New Queen Street');
  assert.equal(live.isRoleQueue, true);
});

test('knows both teams, and every hero the player used', () => {
  const recorder = started();

  recorder.info(roster(0, 'DVA', true, true), 2000);
  recorder.info(roster(1, 'ANA', true), 2000);
  recorder.info(roster(2, 'UNKNOWN', false), 2000);
  recorder.info(roster(3, 'REAPER', false), 2000);
  recorder.info(roster(0, 'WINSTON', true, true), 62000);
  recorder.info(roster(0, 'DVA', true, true), 92000);

  const live = named(liveMatch(recorder.live()), ['D.Va', 'Ana', 'Reaper', 'Winston']);

  assert.deepEqual(live.allies, ['Ana']);
  assert.deepEqual(live.enemies, ['Reaper']);
  assert.deepEqual(live.heroes, [{ hero: 'D.Va', from: 1000 }, { hero: 'Winston', from: 61000 }, { hero: 'D.Va', from: 91000 }]);
});

test('a hero that is briefly hidden between rounds stays known', () => {
  const recorder = started();

  recorder.info(roster(0, 'DVA', true, true), 2000);
  recorder.info(roster(3, 'REAPER', false), 2000);
  recorder.info(roster(0, 'UNKNOWN', true, true), 3000);
  recorder.info(roster(3, 'UNKNOWN', false), 3000);
  recorder.info(roster(0, 'DVA', true, true), 4000);

  const live = liveMatch(recorder.live());

  assert.deepEqual(live.enemies, ['REAPER']);
  assert.deepEqual(live.heroes, [{ hero: 'DVA', from: 1000 }]);
});

test('a finished match is over until the next vote, which starts clean', () => {
  const recorder = started();

  recorder.info(roster(0, 'DVA', true, true), 2000);
  recorder.event('match_end', '', 9000);
  assert.equal(liveMatch(recorder.live()).stage, 'over');
  recorder.info({ screen: { map_options: ['Busan', 'Oasis', 'Ilios'] } }, 10000);

  const live = liveMatch(recorder.live());

  assert.equal(live.stage, 'vote');
  assert.equal(live.map, undefined);
  assert.deepEqual(live.heroes, []);
});
