import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchSituations, suggestPerks } from '../src/perks.ts';

const trait = (role, playstyle, extra = {}) => ({ role, playstyle, barrier: false, crowdControl: false, ...extra });
const traits = {
  Winston: trait('Tank', 'dive', { barrier: true }),
  Tracer: trait('Damage', 'dive'),
  Hudson: trait('Damage', 'brawl', { barrier: true }),
  Ashe: trait('Damage', 'poke'),
  Hanzo: trait('Damage', 'poke'),
  Illari: trait('Support', 'poke', { crowdControl: true }),
  Ana: trait('Support', 'brawl', { crowdControl: true }),
  Mei: trait('Damage', 'brawl', { crowdControl: true }),
  Pharah: trait('Damage', 'poke')
};
const seen = (match, features = {}) =>
  matchSituations({ map: 'Ilios', hero: 'Ana', allies: [], enemies: [], ...match }, traits, features);
const perk = (name, level, isDefault, situations = []) =>
  ({ perk: name, level, default: isDefault, situations, effect: 'Does something', when: 'Sometimes' });

test('nothing is assumed before heroes are known', () => {
  assert.deepEqual(seen({}), []);
  assert.deepEqual(seen({ enemies: ['Brand New'], map: 'Nowhere' }), []);
});

test('two divers are a threat, other styles need three heroes', () => {
  assert.deepEqual(seen({ enemies: ['Tracer'] }), []);
  assert.deepEqual(seen({ enemies: ['Tracer', 'Winston'] }), ['vs_dive', 'vs_barriers']);
  assert.deepEqual(seen({ enemies: ['Ashe', 'Hanzo'] }), []);
  assert.deepEqual(seen({ enemies: ['Ashe', 'Hanzo', 'Illari'] }), ['vs_poke']);
});

test('the player counts towards their own team', () => {
  assert.deepEqual(seen({ hero: 'Ashe', allies: ['Hanzo', 'Illari'] }), ['with_poke']);
});

test('only tank barriers count, along with crowd control, fliers and the map', () => {
  assert.deepEqual(seen({ enemies: ['Hudson'] }), []);
  assert.deepEqual(seen({ enemies: ['Pharah'] }), ['vs_fliers']);
  assert.ok(seen({ enemies: ['Illari', 'Ana', 'Mei'] }).includes('vs_cc'));
  assert.deepEqual(seen({}, { Ilios: ['close_range'] }), ['close_range']);
});

test('the default is suggested unless the other perk fits the match better', () => {
  const perks = [perk('Usual', 'minor', true, ['vs_poke']), perk('Anti-dive', 'minor', false, ['vs_dive'])];
  const pick = situations => suggestPerks(perks, situations)[0];
  assert.equal(pick([]).perk, 'Usual');
  assert.deepEqual(pick([]).because, []);
  assert.equal(pick(['vs_dive']).perk, 'Anti-dive');
  assert.deepEqual(pick(['vs_dive']).because, ['vs_dive']);
  assert.equal(pick(['vs_dive', 'vs_poke']).perk, 'Usual');
});

test('minor and major perks are suggested separately', () => {
  const perks = [perk('A', 'minor', true), perk('B', 'minor', false), perk('C', 'major', false), perk('D', 'major', true)];
  assert.deepEqual(suggestPerks(perks, []).map(p => p.perk), ['A', 'D']);
});

test('a level with only one known perk gives no advice', () => {
  assert.deepEqual(suggestPerks([perk('Only', 'minor', false)], []), []);
  assert.deepEqual(suggestPerks(undefined, []), []);
});
