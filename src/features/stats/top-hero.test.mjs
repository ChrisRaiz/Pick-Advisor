import assert from 'node:assert/strict';
import { test } from 'node:test';
import { topHero } from './top-hero.ts';

const season = games => ({ games });

test('the most played hero of this season comes before the most played of all', () => {
  const career = { Ana: { games: 90, wins: 50 }, Mei: { games: 20, wins: 9 } };
  const stats = { Ana: { current: season(3), 22: season(87) }, Mei: { current: season(20) } };

  assert.deepEqual(topHero({ career, stats }), { name: 'Mei', isThisSeason: true });
});

test('without games this season it is the most played of all', () => {
  const career = { Ana: { games: 90, wins: 50 }, Mei: { games: 20, wins: 9 } };

  assert.deepEqual(topHero({ career, stats: { Mei: { current: season(0), 22: season(20) } } }), { name: 'Ana', isThisSeason: false });
  assert.deepEqual(topHero({ career }), { name: 'Ana', isThisSeason: false });
});

test('there is none without any games', () => {
  assert.equal(topHero(null), undefined);
  assert.equal(topHero({ career: { Ana: { games: 0, wins: 0 } } }), undefined);
});
