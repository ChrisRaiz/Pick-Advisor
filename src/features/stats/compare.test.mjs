import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareHero, findings, findingText, rankRows, shownSeason } from './compare.ts';

const per10 = { Eliminations: 16, Deaths: 8, Assists: 2, 'Hero Damage Done': 8000, 'Healing Done': 200, 'Damage Mitigated': 600 };
const season = (averages, won = 30, lost = 20) => ({ minutes: 500, games: won + lost, won, lost, averages });

test('compares a hero with the average player of the rank, where more is better except deaths', () => {
  const rows = compareHero(season({ Eliminations: 20, Deaths: 10, 'Hero Damage Done': 8000, 'Healing Done': 900 }), per10, 'Damage');
  assert.deepEqual(rows, [
    { name: 'Eliminations', yours: 20, typical: 16, better: 25 },
    { name: 'Deaths', yours: 10, typical: 8, better: -25 },
    { name: 'Hero Damage Done', yours: 8000, typical: 8000, better: 0 }
  ], 'healing says little about a damage hero, and assists were not read');
});

test('uses the stats that matter for each role', () => {
  const all = season({ Eliminations: 1, Deaths: 1, Assists: 1, 'Hero Damage Done': 1, 'Healing Done': 1, 'Damage Mitigated': 1 });
  const names = role => compareHero(all, per10, role).map(({ name }) => name);
  assert.ok(names('Support').includes('Healing Done') && names('Support').includes('Assists'));
  assert.ok(names('Tank').includes('Damage Mitigated') && !names('Tank').includes('Healing Done'));
});

test('skips stats the rank has no average for', () => {
  assert.deepEqual(compareHero(season({ Eliminations: 20 }), { ...per10, Eliminations: 0 }, 'Damage'), []);
  assert.deepEqual(compareHero(season({ Eliminations: 20 }), undefined, 'Damage'), []);
});

test('finds what stands out, biggest first, only with enough games', () => {
  const heroes = [
    { hero: 'Vendetta', games: 50, rows: compareHero(season({ Eliminations: 20, Deaths: 10, 'Hero Damage Done': 8100 }), per10, 'Damage') },
    { hero: 'Sierra', games: 25, rows: compareHero(season({ Eliminations: 12, 'Hero Damage Done': 12000 }), per10, 'Damage') },
    { hero: 'Emre', games: 9, rows: compareHero(season({ Eliminations: 1 }), per10, 'Damage') }
  ];
  const { strengths, toImprove } = findings(heroes);
  assert.deepEqual(strengths.map(({ hero, name }) => [hero, name]), [['Sierra', 'Hero Damage Done'], ['Vendetta', 'Eliminations']]);
  assert.deepEqual(toImprove.map(({ hero, name }) => [hero, name]), [['Vendetta', 'Deaths'], ['Sierra', 'Eliminations']]);
});

test('turns ranks into rows for the chart, oldest season first, leaving out empty ones', () => {
  assert.deepEqual(rankRows({
    current: { Damage: { final: 'Emerald 4', high: 'Emerald 3' } }, 20265: { Tank: { high: 'Gold 1' } }, 13: { Damage: { final: 'Gold 5' }, Tank: { final: 'Gold 3' } }
  }), [
    { season: 'S13', Damage: 10, Tank: 12 },
    { season: 'This season', Damage: 21 }
  ]);
});

test('says a finding in plain words, whichever way the stat counts', () => {
  assert.equal(findingText({ name: 'Deaths', better: -25 }), '25% more deaths');
  assert.equal(findingText({ name: 'Deaths', better: 12 }), '12% fewer deaths');
  assert.equal(findingText({ name: 'Hero Damage Done', better: 15 }), '15% more damage');
  assert.equal(findingText({ name: 'Healing Done', better: -10 }), '10% less healing');
});

test('looks at the current season once it has enough games, and the one before until then', () => {
  const stat = won => season({}, won, 0);
  assert.equal(shownSeason({ current: stat(10), 20265: stat(90) }), 'current');
  assert.equal(shownSeason({ current: stat(9), 20265: stat(90) }), '20265');
  assert.equal(shownSeason({ current: stat(3) }), 'current');
});
