import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kWeights as w } from '../src/weights.ts';
import { buildTailoring, mapKey } from '../src/tailoring.ts';
import { careerError, careerResults, parseProfile } from '../src/profile.ts';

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
