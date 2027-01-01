import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupMatches, matchStats, timeOfDay } from './match-stats.ts';

const heroes = ['Sierra', 'Vendetta'];
const modes = { Busan: 'Control' };
const me = (t, hero_name, stats = {}) => ({ t, name: 'roster_3', value: {
  is_local: true, hero_name, kills: 0, deaths: 0, assists: 0, damage: 0, healed: 0, mitigated: 0, ...stats
} });
const startedAt = new Date(2026, 11, 28, 20, 26).getTime();
const match = (entries, extra) => ({ startedAt, endedAt: startedAt + 630000, entries: [
  { t: 0, name: 'map', value: 2018 }, { t: 0, name: 'game_type', value: 'RANKED' }, ...entries
], ...extra });

test('sums up one ranked match', () => {
  const recorded = match([
    me(30000, 'VENDETTA'), { t: 200000, name: 'roster_4', value: { hero_name: 'ANA', damage: 9 } },
    me(430000, 'SIERRA', { kills: 8, damage: 4000 }), me(620000, 'SIERRA', { kills: 12, deaths: 5, assists: 2, damage: 7000 }),
    { t: 625000, name: 'match_outcome', value: 'victory' }, { t: 630000, name: 'match_outcome', value: null }
  ]);

  assert.deepEqual(matchStats([recorded], heroes, modes), [{
    startedAt, map: 'Busan', mode: 'Control', hero: 'Vendetta', heroes: ['Vendetta', 'Sierra'], result: 'victory',
    minutes: 10, kills: 12, deaths: 5, assists: 2, damage: 7000, healing: 0, mitigation: 0
  }]);
});

test('leaves out unranked and unfinished matches, and ones without the player', () => {
  const custom = match([me(0, 'VENDETTA')]);
  custom.entries[1].value = 'CUSTOM_GAME';
  assert.deepEqual(matchStats([custom, match([me(0, 'VENDETTA')], { endedAt: null }), match([])], heroes, modes), []);
});

test('keeps a match on an unknown map or with an unknown result', () => {
  const recorded = match([me(0, 'VENDETTA')]);
  recorded.entries[0].value = 99999;
  const [stats] = matchStats([recorded], heroes, modes);
  assert.deepEqual([stats.map, stats.mode, stats.result], [undefined, undefined, undefined]);
});

const played = (mode, result, damage = 0) => ({ mode, result, damage, minutes: 10 });

test('gives the win rate of each group, without draws, and hides small groups', () => {
  const matches = [
    ...Array(3).fill(played('Control', 'victory', 9000)), ...Array(2).fill(played('Control', 'defeat', 4000)),
    played('Control', 'draw', 7000), ...Array(4).fill(played('Push', 'victory')), ...Array(9).fill(played(undefined, 'victory'))
  ];
  assert.deepEqual(groupMatches(matches, m => m.mode, 5), [{ name: 'Control', matches: 6, winRate: 60, damage: 7000 }]);
});

test('a group of draws has no win rate', () => {
  assert.equal(groupMatches(Array(5).fill(played('Push', 'draw')), m => m.mode, 5)[0].winRate, undefined);
});

test('splits the day in four', () => {
  const at = hour => timeOfDay({ startedAt: new Date(2026, 0, 1, hour).getTime() });
  assert.deepEqual([4, 5, 11, 12, 17, 21, 22, 0].map(at),
    ['Night', 'Morning', 'Morning', 'Afternoon', 'Evening', 'Evening', 'Night', 'Night']);
});

test('counts only the rounds, without their setup time, like the game does', () => {
  // The rounds of a recorded match on Oasis, which the game's own page gives 13:38 of play time
  const round = (start, end) => [{ t: start * 1000, name: 'round_start', value: '' }, { t: end * 1000, name: 'round_end', value: '' }];
  const recorded = match([me(25000, 'VENDETTA', { damage: 11360 }), ...round(26, 337), ...round(338, 631), ...round(632, 965)],
    { endedAt: startedAt + 972000 });
  const [{ minutes }] = matchStats([recorded], heroes, modes);
  assert.ok(Math.abs(minutes - (13 + 38 / 60)) < 0.05, `${minutes}`);
});

test('matches without damage are left out of its average', () => {
  const match = (damage, minutes) => ({ hero: 'Mei', result: 'victory', damage, minutes });
  const [both] = groupMatches([match(8000, 10), match(undefined, 10)], ({ hero }) => hero, 1);
  const [none] = groupMatches([match(undefined, 10)], ({ hero }) => hero, 1);

  assert.equal(both.damage, 8000);
  assert.equal(both.matches, 2);
  assert.equal(none.damage, undefined);
});
