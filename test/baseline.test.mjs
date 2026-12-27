import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBaseline } from '../src/baseline.ts';

const file = { traits: { Ana: {} }, perks: { Ana: [] }, mapFeatures: {}, mapModes: { Ilios: 'Control' }, ranks: { 'All Ranks': { id: 'all' }, Gold: { id: 'gold' } } };
const serve = (t, response) => t.mock.method(globalThis, 'fetch', async () => response);

test('loads the statistics for the format and rank', async t => {
  const fetched = serve(t, { ok: true, json: async () => file });
  assert.deepEqual(await loadBaseline('6v6', 'Gold'), {
    baseline: { id: 'gold' }, traits: file.traits, perks: file.perks, mapFeatures: file.mapFeatures, mapModes: file.mapModes
  });
  assert.match(fetched.mock.calls[0].arguments[0], /baseline-6v6\.json$/);
});

test('an unknown or missing rank uses All Ranks', async t => {
  serve(t, { ok: true, json: async () => file });
  assert.equal((await loadBaseline('5v5', undefined)).baseline.id, 'all');
  assert.equal((await loadBaseline('5v5', 'Unranked')).baseline.id, 'all');
});

test('a missing file is reported instead of giving empty predictions', async t => {
  serve(t, { ok: false, status: 404 });
  await assert.rejects(loadBaseline('5v5', 'Gold'), /baseline-5v5/);
});
