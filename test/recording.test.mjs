import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recordingFile } from '../src/recording.ts';

const match = (startedAt, entries) => ({ startedAt, endedAt: startedAt + 1000, entries });
const entry = (name, value) => ({ t: 0, name, value });

const played = match(Date.UTC(2026, 11, 28, 19, 30), [
  entry('map', '1850'),
  entry('kill_feed', { attacker: 'Rival', victim: 'Chosen', supporter: '', attacker_hero_name: 'ANA' }),
  entry('roster_0', { player_name: 'Chosen', is_local: true, hero_name: 'KIRIKO', kills: 3 }),
  entry('roster_7', { player_name: 'Rival', is_local: false, hero_name: 'ANA' }),
  entry('kill_feed', '{"attacker":"Rival')
]);

test('the file holds every match with its map name', () => {
  const { matches } = JSON.parse(recordingFile([played, match(5, [])]).content);
  assert.deepEqual(matches.map(m => [m.startedAt, m.mapName]), [[played.startedAt, 'Ilios'], [5, undefined]]);
  assert.equal(matches[0].entries.length, played.entries.length);
});

test('player names are replaced, and the same player keeps the same label', () => {
  const { content } = recordingFile([played]);
  assert.doesNotMatch(content, /Rival|Chosen/);
  const [, kill, me, rival] = JSON.parse(content).matches[0].entries.map(e => e.value);
  assert.deepEqual(kill, { attacker: 'Player 1', victim: 'Me', supporter: '', attacker_hero_name: 'ANA' });
  assert.deepEqual([me.player_name, me.hero_name, me.kills], ['Me', 'KIRIKO', 3]);
  assert.equal(rival.player_name, 'Player 1');
});

test('a name written differently in the player list and kill feed is one player', () => {
  const { content } = recordingFile([match(1, [
    entry('roster_0', { player_name: 'CHOSEN', is_local: true }),
    entry('kill_feed', { attacker: 'Chosen', victim: 'chosen#1234' })
  ])]);
  assert.deepEqual(JSON.parse(content).matches[0].entries[1].value, { attacker: 'Me', victim: 'Me' });
});

test('the file is named after the newest match', () => {
  assert.equal(recordingFile([match(5, []), played]).name, 'matches-2026-12-28T19-30-00.json');
});
