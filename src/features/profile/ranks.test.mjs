import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inSeasonOrder, kRankNames, mergeRanks, rankOf, rankValue, seasonLabel, rankNow, withoutGaps } from './ranks.ts';

test('ranks rise by one for each division', () => {
  assert.equal(kRankNames.length, 45);
  assert.equal(rankValue('Bronze 5'), 0);
  assert.equal(rankValue('Bronze 1'), 4);
  assert.equal(rankValue('Silver 5'), 5);
  assert.equal(rankValue('Champion 1'), 44);
  assert.equal(rankValue(undefined), undefined);
  assert.equal(rankValue('nonsense'), undefined);
});

test('puts seasons in order, from before they restarted each year to now', () => {
  assert.deepEqual(['current', '20265', '1', '20264', '13', '202610', '20271', '12'].sort(inSeasonOrder),
    ['1', '12', '13', '20264', '20265', '202610', '20271', 'current']);
});

test('a new import replaces the seasons it read and the old current season', () => {
  const rank = final => ({ Damage: { final } });
  assert.deepEqual(
    mergeRanks({ current: rank('Gold 1'), 20265: rank('Gold 5'), 13: rank('Silver 1') }, { 20266: rank('Gold 2'), 20265: rank('Gold 4') }),
    { 20266: rank('Gold 2'), 20265: rank('Gold 4'), 13: rank('Silver 1') });
  assert.deepEqual(mergeRanks(undefined, { current: rank('Gold 1') }), { current: rank('Gold 1') });
  assert.deepEqual(mergeRanks({ current: rank('Gold 1') }, {}), { current: rank('Gold 1') }, 'nothing was read');
});

test('names seasons so that old and new numbers cannot be confused', () => {
  assert.deepEqual(['20265', '5', 'current'].map(seasonLabel), ['2026 S5', 'S5', 'This season']);
});

test('compares with the exact rank of this season, else the one set without a season', () => {
  const seasonRanks = { current: { Tank: { final: 'Platinum 4' }, Support: { final: 'Champion 5' } } };
  assert.equal(rankOf({ ranks: { Tank: 'Gold' }, seasonRanks }, 'Tank'), 'Platinum');
  assert.equal(rankOf({ ranks: { Tank: 'Gold' } }, 'Tank'), 'Gold', 'set before exact ranks could be chosen');
  assert.equal(rankOf({ ranks: { 'Open Queue': 'Emerald 3' } }, 'Open Queue'), 'Emerald');
  assert.equal(rankOf({ ranks: { 'Open Queue': 'Champion 2' } }, 'Open Queue'), 'Grandmaster+');
  assert.equal(rankOf({ ranks: {}, seasonRanks }, 'Tank'), 'Platinum');
  assert.equal(rankOf({ ranks: {}, seasonRanks }, 'Support'), 'Grandmaster+', 'the statistics have these together');
  assert.equal(rankOf({ ranks: {}, seasonRanks }, 'Damage'), undefined);
  assert.equal(rankOf(null, 'Damage'), undefined);
});

test('the rank now is the exact one from the profile, or else the typed tier', () => {
  const profile = { ranks: { Tank: 'Gold', Support: 'Grandmaster+' }, seasonRanks: { current: { Tank: { final: 'Gold 2' } } } };

  assert.deepEqual(rankNow(profile, 'Tank'), { name: 'Gold 2', value: 13 });
  assert.deepEqual(rankNow(profile, 'Support'), { name: 'Grandmaster+', value: 35 }, 'the start of the tier');
  assert.deepEqual(rankNow({ ranks: { 'Open Queue': 'Emerald 3' } }, 'Open Queue'), { name: 'Emerald 3', value: 22 });
  assert.equal(rankNow(profile, 'Damage'), undefined);
  assert.equal(rankNow(null, 'Tank'), undefined);
});

test('leaves out ranks without a value, and seasons without a rank', () => {
  const history = { 13: { Tank: { final: undefined, high: '' } }, current: { Tank: { final: 'Gold 2', high: '' }, Damage: {} } };

  assert.deepEqual(withoutGaps(history), { current: { Tank: { final: 'Gold 2' } } });
});
