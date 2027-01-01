import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kWeights as w } from '../advice/weights.ts';
import { buildTailoring, mapKey } from '../advice/tailoring.ts';
import { careerError, careerResults, careerWithout, parseProfile, sameCareer, withImport } from './profile.ts';

const baseline = { heroes: { Ana: { win: 50, pick: 5 }, Kiriko: { win: 54, pick: 5 } } };
const tailor = career => buildTailoring(careerResults(career, baseline, w), w);

test('ranked stats are optional but must make sense when typed', () => {
  assert.equal(careerError('', ''), undefined);
  assert.equal(careerError('120', '66'), undefined);
  assert.equal(careerError('5', '0'), undefined);
  assert.match(careerError('120', ''), /both/);
  assert.match(careerError('abc', ''), /both/);
  assert.match(careerError('12.5', '3'), /whole number/);
  assert.match(careerError('-4', '3'), /whole number/);
  assert.match(careerError('10', '11'), /more wins than games/);
});

test('a hero the game lists with 0 games counts as having no stats', () => {
  assert.equal(careerError('0', '0'), undefined);
  assert.equal(careerError('0', ''), undefined);
  assert.match(careerError('0', '1'), /more wins than games/);
});

test('career stats raise a hero the player wins more with than others do', () => {
  const t = tailor({ Ana: { games: 200, wins: 120 } });
  assert.ok(t.effects.Ana > 1, `${t.effects.Ana}`);
  assert.equal(t.experience.Ana, 200 * w.careerTrust);
});

test('winning only as often as everyone else on that hero adds nothing', () => {
  const t = tailor({ Kiriko: { games: 100, wins: 54 } });
  assert.ok(Math.abs(t.effects.Kiriko) < 1e-9);
});

test('career stats teach nothing about maps, because they do not say where', () => {
  const t = tailor({ Ana: { games: 200, wins: 120 } });
  assert.deepEqual(Object.keys(t.effects).sort(), ['', 'Ana']);
  assert.equal(t.effects[mapKey('Ana', undefined)], undefined);
});

test('a hero missing from the statistics is compared with an even chance', () => {
  assert.deepEqual(careerResults({ New: { games: 10, wins: 4 } }, baseline, w).map(r => r.expected), [50, 50]);
});

test('missing or damaged saved answers count as not set up', () => {
  assert.equal(parseProfile(null), null);
  assert.equal(parseProfile('{broken'), null);
  assert.equal(parseProfile('{"rank":"Gold"}'), null);
  const saved = { format: '5v5', ranks: { Damage: 'Gold' }, heroes: ['Ana'], career: {}, savedAt: 1 };
  assert.deepEqual(parseProfile(JSON.stringify(saved)), saved);
  const { ranks, ...older } = saved;
  assert.deepEqual(parseProfile(JSON.stringify(older)).ranks, {}, 'answers saved before ranks by role');
});

test('imported stats replace those heroes only and keep the other answers', () => {
  const saved = {
    format: '6v6', ranks: { Damage: 'Gold' }, heroes: ['Ana', 'Mei'],
    career: { Ana: { games: 5, wins: 1 }, Mei: { games: 9, wins: 4 } }, savedAt: 1
  };
  const imported = { Ana: { games: 20, wins: 12 }, Echo: { games: 3, wins: 2 } };
  assert.deepEqual(withImport(saved, imported), {
    ...saved, heroes: ['Ana', 'Mei', 'Echo'], career: { ...imported, Mei: { games: 9, wins: 4 } }
  });
  assert.deepEqual(withImport(null, imported).heroes, ['Ana', 'Echo']);
});

test('heroes without stats are saved as zero, but never replace numbers or count as played', () => {
  const saved = {
    format: '5v5', ranks: {}, heroes: ['Mei'], career: { Mei: { games: 9, wins: 4 } }, savedAt: 1
  };
  const profile = withImport(saved, { Ana: { games: 20, wins: 12 } }, ['Mei', 'Echo']);
  assert.deepEqual(profile.career, {
    Ana: { games: 20, wins: 12 }, Mei: { games: 9, wins: 4 }, Echo: { games: 0, wins: 0 }
  });
  assert.deepEqual(profile.heroes, ['Mei', 'Ana']);
  // Importing again after playing Echo only changes the numbers
  assert.deepEqual(withImport(profile, { Echo: { games: 2, wins: 1 } }).career.Echo, { games: 2, wins: 1 });
});

test('a hero with zero games teaches nothing', () => {
  assert.deepEqual(careerResults({ Ana: { games: 0, wins: 0 } }, baseline, w), []);
});

test('totals are the same whatever order the heroes are in', () => {
  const [Ana, Mei] = [{ games: 5, wins: 1 }, { games: 0, wins: 0 }];
  assert.equal(sameCareer({ Ana, Mei }, { Mei, Ana }), true);
  assert.equal(sameCareer({ Ana }, { Ana, Mei }), false);
  assert.equal(sameCareer({ Ana }, { Ana: { games: 6, wins: 1 } }), false);
});

test('all-time hours are replaced by an import that read them, and kept otherwise', () => {
  const first = withImport(null, {}, [], { Ana: 1045 });
  assert.deepEqual(first.hours, { Ana: 1045 });
  assert.deepEqual(first.heroes, [], 'old hours do not mean they still play the hero');
  assert.deepEqual(withImport(first, {}, [], {}).hours, { Ana: 1045 });
  assert.deepEqual(withImport(first, {}, [], { Mei: 3 }).hours, { Mei: 3 });
});

test('a match known in detail is taken out of the totals, so it counts once', () => {
  const career = { Ana: { games: 10, wins: 6 }, Mei: { games: 1, wins: 0 } };
  const result = (hero, won, weight) => ({ hero, won, weight, enemies: [], expected: 50 });

  assert.deepEqual(
    careerWithout(career, [result('Ana', true, 1), result('Ana', false, 0.5), result('Mei', true, 1), result('Reaper', true, 1)]),
    { Ana: { games: 8.5, wins: 5 }, Mei: { games: 1, wins: 0 } }
  );
});
