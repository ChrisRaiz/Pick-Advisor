import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kWeights } from '../advice/weights.ts';
import { banAdvice, mapAdvice, pickAdvice, swapAdvice } from './advise.ts';

const trait = role => ({ role, aimTypes: ['tracking'], aimDemand: 3, difficulty: 3, mobility: 3, range: 'mid', playstyle: 'brawl', barrier: false, crowdControl: false });
const hero = (win, pick = 20) => ({ win, pick });
const context = (experience = { Mei: 50 }) => ({
  baseline: {
    heroes: { Mei: hero(50), Reaper: hero(50), Echo: hero(50), Ana: hero(50), Zarya: hero(50, 40), Sigma: hero(50, 40) },
    maps: { Oasis: { Mei: 4, Reaper: -4 }, Busan: { Mei: -4, Reaper: 4 } },
    modes: {}, synergies: { Echo: { Ana: 10 } },
    matchups: { Mei: { Zarya: -20, Sigma: -20, Ana: 10 }, Reaper: { Zarya: 30 } },
    bans: { 'All Maps': { Zarya: 90 } }
  },
  tailoring: { effects: {}, experience, matches: 50 },
  traits: { Mei: trait('Damage'), Reaper: trait('Damage'), Echo: trait('Damage'), Ana: trait('Support'), Zarya: trait('Tank'), Sigma: trait('Tank') },
  weights: kWeights, newHeroPenalty: false
});
const match = { stage: 'playing', isRoleQueue: true, mapOptions: [], bans: [], allies: [], enemies: [], heroes: [{ hero: 'Mei', from: 0 }], map: 'Oasis' };

test('maps are worth what the heroes the player uses can do on them', () => {
  const maps = mapAdvice(['Busan', 'Oasis'], context(), {});

  assert.deepEqual(maps.map(({ map }) => map), ['Oasis', 'Busan']);
  assert.equal(maps[0].hero, 'Mei');
  assert.equal(maps[0].chance, 54);
  assert.equal(mapAdvice(['Busan', 'Oasis'], context({ Reaper: 50 }), {})[0].map, 'Busan');
});

test('without any heroes to go by there is no map or ban advice', () => {
  assert.deepEqual(mapAdvice(['Busan'], context({}), {}), []);
  assert.deepEqual(banAdvice(['Busan'], context({}), {}), []);
});

test('bans go to what hurts the player, unless others will ban it anyway', () => {
  const bans = banAdvice([], context(), {});

  // Both hurt as much, but Zarya is banned in most matches already
  assert.equal(bans[0].hero, 'Sigma');
  assert.equal(bans[1].hero, 'Zarya');
  assert.ok(!bans.some(({ hero }) => hero === 'Ana'));
  assert.ok(!bans.some(({ hero }) => hero === 'Mei'));
});

test('picks leave out banned heroes, those of teammates and other roles', () => {
  const picks = pickAdvice({ ...match, bans: ['Echo'], allies: ['Reaper'] }, context(), {});

  assert.deepEqual(picks.map(pick => pick.hero), ['Mei']);
});

test('before the game reports a hero, the role is the one the player uses most', () => {
  const picks = pickAdvice({ ...match, heroes: [] }, context({ Ana: 50, Mei: 20 }), {});

  assert.deepEqual(picks.map(pick => pick.hero), ['Ana']);
});

test('a pick says what speaks for it', () => {
  const picks = pickAdvice({ ...match, allies: ['Ana'], enemies: ['Zarya'] }, context(), {});
  const why = Object.fromEntries(picks.map(pick => [pick.hero, pick.reasons]));

  assert.ok(why.Reaper.includes('Good against Zarya'));
  assert.ok(why.Mei.includes('Good on Oasis'));
  assert.ok(why.Echo.includes('Works well with Ana'));
});

test('a swap has to be worth more than it costs', () => {
  const at = { ...match, map: 'Busan', enemies: ['Zarya', 'Sigma'] };
  const early = swapAdvice(at, context(), {}, 60000);

  assert.equal(early.swaps[0].hero, 'Reaper');
  assert.equal(early.swaps[0].suggest, true);
  assert.equal(swapAdvice({ ...match, heroes: [{ hero: 'Reaper', from: 0 }], map: 'Busan' }, context(), {}, 60000).swaps.some(({ suggest }) => suggest), false);
});

test('many quick swaps are pointed out', () => {
  const heroes = ['Mei', 'Reaper', 'Echo', 'Mei'].map((name, i) => ({ hero: name, from: i * 60000 }));

  assert.equal(swapAdvice({ ...match, heroes }, context(), {}, 250000).isOverSwapping, true);
  assert.equal(swapAdvice(match, context(), {}, 250000).isOverSwapping, false);
});

test('a hero is new when the player has hardly any matches or hours on them', () => {
  const newOnes = (about) => pickAdvice(match, { ...context(), ...about }, {}).filter(({ isNew }) => isNew).map(pick => pick.hero);

  assert.deepEqual(newOnes({}).sort(), ['Echo', 'Reaper']);
  assert.deepEqual(newOnes({ hours: { Reaper: 3, Echo: 0.2 } }), ['Echo']);
});
