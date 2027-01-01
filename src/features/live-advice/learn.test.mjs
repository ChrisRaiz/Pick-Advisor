import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kWeights } from '../advice/weights.ts';
import { matchResults } from './learn.ts';

const baseline = { heroes: { Mei: { win: 52, pick: 9 }, Reaper: { win: 50, pick: 9 }, Ana: { win: 50, pick: 9 } }, maps: {}, modes: {}, matchups: {}, synergies: {} };
const traits = { Mei: { role: 'Damage' }, Reaper: { role: 'Damage' }, Ana: { role: 'Support' } };
const own = (t, hero) => ({ t, name: 'roster_0', value: { hero_name: hero, is_local: true, is_teammate: true } });
const match = (outcome, entries = [own(0, 'MEI')], type = 'RANKED') => ({
  startedAt: 1000, endedAt: 601000,
  entries: [{ t: 0, name: 'game_type', value: type }, { t: 0, name: 'map', value: '2795' }, ...entries,
    { t: 0, name: 'roster_1', value: { hero_name: 'ANA', is_local: false, is_teammate: false } },
    { t: 590000, name: 'match_outcome', value: outcome }, { t: 600000, name: 'match_outcome', value: null }]
});
const learn = (one, now = 1000) => matchResults([one], { baselineOf: () => baseline, traits, mapModes: { 'New Queen Street': 'Push' }, weights: kWeights }, now);

test('a won match counts for its hero, map, mode and enemies', () => {
  assert.deepEqual(learn(match('victory')), [
    { hero: 'Mei', map: 'New Queen Street', mode: 'Push', enemies: ['Ana'], won: true, expected: 52, weight: 1 }
  ]);
});

test('a hero swapped to counts less, and one played under a minute not at all', () => {
  const results = learn(match('defeat', [own(0, 'MEI'), own(300000, 'REAPER'), own(570000, 'ANA')]));

  assert.deepEqual(results.map(({ hero }) => hero), ['Mei', 'Reaper']);
  assert.equal(results[0].won, false);
  assert.ok(Math.abs(results[0].weight - 300 / 570) < 1e-9);
  assert.ok(Math.abs(results[1].weight - 270 / 570 * kWeights.learning.swappedTo) < 1e-9);
});

test('older matches count less', () => {
  const later = 1000 + kWeights.learning.halfAfterDays * 86400000;

  assert.equal(learn(match('victory'), later)[0].weight, 0.5);
});

test('draws, unranked and unfinished matches teach nothing', () => {
  assert.deepEqual(learn(match('draw')), []);
  assert.deepEqual(learn(match('victory', undefined, 'QUICK_PLAY')), []);
  assert.deepEqual(learn({ ...match('victory'), endedAt: null }), []);
});
