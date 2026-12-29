import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MatchRecorder } from '../src/match-log.ts';

const setup = () => {
  const saved = [];
  return { saved, last: () => saved[saved.length - 1], rec: new MatchRecorder(m => saved.push(m)) };
};
const player = (hero, extra = {}) => ({
  roster: {
    roster_0: JSON.stringify({
      player_name: 'ME', battlenet_tag: 'Me#1234', is_local: true, hero_name: hero, kills: 0, ...extra
    })
  }
});
const named = (match, name) => match.entries.filter(e => e.name === name);

test('saves a match with the info that was known before it started', () => {
  const { rec, saved, last } = setup();
  rec.info({ match_info: { map: '212', game_type: 'RANKED' } }, 500);
  rec.event('match_start', '', 1000);
  rec.event('match_end', '', 5000);
  assert.equal(saved.length, 1);
  assert.equal(last().startedAt, 1000);
  assert.equal(last().endedAt, 5000);
  assert.deepEqual(named(last(), 'map'), [{ t: 0, name: 'map', value: '212' }]);
  assert.equal(named(last(), 'game_type')[0].value, 'RANKED');
});

test('keeps an outcome that arrives after the match ends', () => {
  const { rec, last } = setup();
  rec.event('match_start', '', 1000);
  rec.event('match_end', '', 5000);
  rec.info({ match_info: { match_outcome: 'victory' } }, 6000);
  assert.equal(named(last(), 'match_outcome')[0].value, 'victory');
});

test('records the same outcome twice in a row without carrying it into the next match', () => {
  const { rec, last } = setup();
  for (const start of [1000, 10000]) {
    rec.event('match_start', '', start);
    rec.event('round_end', '', start + 100);
    assert.equal(named(last(), 'match_outcome').length, 0);
    rec.info({ match_info: { match_outcome: 'victory' } }, start + 500);
    rec.event('match_end', '', start + 1000);
    assert.equal(named(last(), 'match_outcome').length, 1);
  }
});

test('ignores info for the next match once a match has ended', () => {
  const { rec, last } = setup();
  rec.info({ match_info: { map: '212' } }, 0);
  rec.event('match_start', '', 1000);
  rec.event('match_end', '', 5000);
  rec.info({ match_info: { map: '91' } }, 8000);
  rec.info({ match_info: { match_outcome: 'defeat' } }, 8001);
  assert.deepEqual(named(last(), 'map').map(e => e.value), ['212']);
});

test('keeps only the first and closing stats for each hero, so swaps are measurable', () => {
  const { rec, last } = setup();
  rec.event('match_start', '', 0);
  rec.info(player('ANA'), 100);
  rec.info(player('ANA', { kills: 1 }), 200);
  rec.info(player('ANA', { kills: 2 }), 300);
  rec.info(player('KIRIKO', { kills: 2 }), 400);
  rec.info(player('KIRIKO', { kills: 5 }), 500);
  rec.event('match_end', '', 600);
  assert.deepEqual(
    named(last(), 'roster_0').map(e => [e.t, e.value.hero_name, e.value.kills]),
    [[100, 'ANA', 0], [300, 'ANA', 2], [400, 'KIRIKO', 2], [500, 'KIRIKO', 5]]
  );
});

test('never stores BattleTags', () => {
  const { rec, last } = setup();
  rec.info({ game_info: { battle_tag: 'Me#1234' } }, 0);
  rec.event('match_start', '', 0);
  rec.info(player('ANA'), 100);
  rec.event('match_end', '', 200);
  assert.equal(JSON.stringify(last()).includes('#1234'), false);
  assert.equal(named(last(), 'roster_0')[0].value.player_name, 'ME');
});

test('does not carry players from one match into the next', () => {
  const { rec, last } = setup();
  rec.info(player('ANA'), 0);
  rec.event('match_start', '', 100);
  rec.event('match_end', '', 200);
  rec.event('match_start', '', 300);
  rec.event('match_end', '', 400);
  assert.equal(named(last(), 'roster_0').length, 0);
});

test('decodes the kill feed and keeps malformed data as text', () => {
  const { rec, last } = setup();
  rec.event('match_start', '', 0);
  rec.event('kill_feed', '{"attacker_hero_name":"PHARAH"}', 100);
  rec.event('kill_feed', '{broken', 200);
  rec.event('match_end', '', 300);
  assert.deepEqual(named(last(), 'kill_feed').map(e => e.value), [{ attacker_hero_name: 'PHARAH' }, '{broken']);
});

test('saves progress each round so closing the app loses little', () => {
  const { rec, saved, last } = setup();
  rec.event('match_start', '', 0);
  rec.info(player('ANA'), 100);
  rec.info(player('ANA', { kills: 3 }), 200);
  rec.event('round_end', '', 300);
  assert.equal(saved.length, 1);
  assert.equal(last().endedAt, null);
  assert.equal(named(last(), 'roster_0')[1].value.kills, 3);
});

test('saves an unfinished match when the game closes', () => {
  const { rec, saved, last } = setup();
  rec.event('match_start', '', 0);
  rec.stop();
  rec.stop();
  assert.equal(saved.length, 1);
  assert.equal(last().endedAt, null);
});

test('keeps an unfinished match when a new one starts', () => {
  const { rec, saved } = setup();
  rec.event('match_start', '', 0);
  rec.event('match_start', '', 1000);
  assert.deepEqual(saved.map(m => m.startedAt), [0]);
});

test('ignores events outside a match', () => {
  const { rec, saved } = setup();
  rec.event('respawn', null, 0);
  rec.stop();
  assert.equal(saved.length, 0);
});

test('puts the map vote and bans in the match they belong to only', () => {
  const { rec, last } = setup();
  rec.info({ screen: { map_options: ['Ilios', 'Oasis', 'Nepal'], bans: ['Mei'] } }, 0);
  rec.event('match_start', '', 1000);
  rec.event('match_end', '', 2000);
  assert.deepEqual(named(last(), 'map_options')[0].value, ['Ilios', 'Oasis', 'Nepal']);
  assert.deepEqual(named(last(), 'bans')[0].value, ['Mei']);

  rec.event('match_start', '', 3000);
  rec.event('match_end', '', 4000);
  assert.equal(named(last(), 'map_options').length, 0);
  assert.equal(named(last(), 'bans').length, 0);
});

test('keeps the final score, even when it is read after the match ends', () => {
  const { rec, last } = setup();
  rec.event('match_start', '', 1000);
  rec.event('match_end', '', 5000);
  rec.info({ screen: { final_score: [0, 1] } }, 6000);
  assert.deepEqual(named(last(), 'final_score')[0].value, [0, 1]);

  rec.event('match_start', '', 7000);
  rec.event('match_end', '', 8000);
  assert.equal(named(last(), 'final_score').length, 0);
});
