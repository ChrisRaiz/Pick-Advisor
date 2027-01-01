import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBaseline, loadHeroes } from './baseline.ts';

const serve = (t, response) => t.mock.method(globalThis, 'fetch', async path => ({ ok: true, json: async () => ({ path }), ...response }));

test('loads only the statistics for the format and rank', async t => {
  serve(t);
  assert.equal((await loadBaseline('6v6', 'Gold')).path, 'data/6v6/gold.json');
  assert.equal((await loadBaseline('5v5', 'Grandmaster+')).path, 'data/5v5/grandmaster.json');
});

test('an unknown or missing rank uses all ranks', async t => {
  serve(t);
  assert.equal((await loadBaseline('5v5', undefined)).path, 'data/5v5/all-ranks.json');
  assert.equal((await loadBaseline('5v5', 'Unranked')).path, 'data/5v5/all-ranks.json');
});

test('what does not depend on the rank comes from a file of its own', async t => {
  serve(t);
  assert.equal((await loadHeroes()).path, 'data/heroes.json');
});

test('a missing file is reported instead of giving empty predictions', async t => {
  serve(t, { ok: false, status: 404 });
  await assert.rejects(loadBaseline('5v5', 'Gold'), /data\/5v5\/gold\.json: 404/);
  await assert.rejects(loadHeroes(), /data\/heroes\.json: 404/);
});
