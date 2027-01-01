import assert from 'node:assert/strict';
import { test } from 'node:test';
import { edgesOn, findInsights, recordOf, reportAverages } from './hero-insights.ts';
import { smoothPath } from './smooth-path.ts';

const baseline = {
  heroes: { Ana: { win: 50, pick: 20 } },
  maps: { Oasis: { Ana: 2.4 }, Ilios: { Ana: -3 }, Busan: { Ana: 0.3 }, Rialto: { Ana: 4 } }, modes: {},
  matchups: { Ana: { Genji: -3.4 }, Reaper: { Ana: -5 } }, synergies: { Lúcio: { Ana: 1.6 } },
  bans: { 'All Maps': { Ana: 24 } }
};
const match = (part = {}) => ({ hero: 'Ana', heroes: ['Ana'], map: 'Oasis', result: 'victory', ...part });
const names = list => list.map(({ name }) => name);

test('finds the maps, enemies and partners that matter most, whichever way round they are listed', () => {
  const { maps, enemies, partners } = edgesOn(baseline, 'Ana', ['Ana', 'Genji', 'Reaper', 'Lúcio']);

  assert.deepEqual(names(maps.best), ['Rialto', 'Oasis'], 'the best first, without tiny differences');
  assert.deepEqual(names(maps.worst), ['Ilios']);
  assert.deepEqual(enemies, { best: [{ name: 'Reaper', points: 5 }], worst: [{ name: 'Genji', points: -3.4 }] });
  assert.deepEqual(names(partners.best), ['Lúcio']);
});

test('counts only finished matches on the hero', () => {
  const matches = [match(), match({ result: 'defeat' }), match({ result: undefined }), match({ hero: 'Reaper', heroes: ['Reaper'] })];

  assert.deepEqual(recordOf(matches, 'Ana'), { won: 1, lost: 1 });
  assert.deepEqual(recordOf(matches, 'Ana', 'Ilios'), { won: 0, lost: 0 });
});

test('averages the match reports by play time', () => {
  const report = (minutes, stats) => match({ heroStats: { Ana: { minutes, stats } } });
  const matches = [report(10, { 'Final Blows': '5', 'Scoped Accuracy': '40%' }), report(30, { 'Final Blows': '3', 'Scoped Accuracy': '60%' }), match()];

  assert.deepEqual(reportAverages(matches, 'Ana'), {
    matches: 2, averages: [{ name: 'Final Blows', value: 2, unit: '' }, { name: 'Scoped Accuracy', value: 55, unit: '%' }]
  });
  assert.equal(reportAverages([match()], 'Ana').matches, 0);
});

const season = (won, lost, averages) => ({ games: won + lost, won, lost, averages, rows: [] });
const facts = (part = {}) => ({
  hero: 'Ana', role: 'Support', others: 'Gold players', totals: { games: 100, wins: 56 }, allGames: 200, baseline, seasons: {}, ...part
});

test('points out the win rate, share of games and bans', () => {
  assert.deepEqual(findInsights(facts()).map(({ amount, isGood }) => [amount, isGood]), [['+6', true], ['24%', undefined], ['50%', undefined]]);
  assert.deepEqual(findInsights(facts({ totals: { games: 10, wins: 9 } })).map(({ amount }) => amount), ['24%'], 'ten games are mostly chance');
});

test('compares the two newest seasons with enough games', () => {
  const seasons = {
    current: season(15, 10, { Deaths: 6, Eliminations: 10 }), 20265: season(2, 1, { Deaths: 1 }),
    20264: season(10, 15, { Deaths: 8, Eliminations: 10.2 })
  };
  const found = findInsights(facts({ seasons })).filter(({ text }) => text.includes('2026 S4'));

  assert.deepEqual(found.map(({ amount, isGood }) => [amount, isGood]), [['+20', true], ['25%', true]]);
  assert.match(found[1].text, /fewer deaths/);
});

test('a smooth line goes through its points without rising above or falling below them', () => {
  const path = smoothPath([[0, 10], [10, 20], [20, 20], [30, 5]]);
  const numbers = path.match(/-?[\d.]+/g).map(Number);

  assert.ok(path.startsWith('M0 10C'));
  assert.ok(numbers.filter((_, i) => i % 2).every(y => y >= 5 && y <= 20));
  assert.equal(smoothPath([[1, 2]]), 'M1 2');
});
