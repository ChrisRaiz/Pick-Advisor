import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { deleteMatches, saveMatch } from '../match-log/match-store.ts';
import { loadStats } from './load-stats.ts';

const storage = new Map();
let saved;
let reads;

// As much of the browser's database as the app uses
function open() {
  const opened = {};
  const store = {
    put: match => { saved.set(match.startedAt, match); return {}; },
    clear: () => { saved.clear(); return {}; },
    getAll: () => { reads++; return { result: [...saved.values()] }; }
  };
  const transaction = () => {
    const tx = { objectStore: () => store };
    setTimeout(() => tx.oncomplete());
    return tx;
  };
  opened.result = { transaction, close() {} };
  setTimeout(() => opened.onsuccess());
  return opened;
}

const match = (startedAt, outcome) => ({
  startedAt, endedAt: startedAt + 600000, entries: [
    { t: 0, name: 'game_type', value: 'RANKED' }, { t: 0, name: 'map', value: 'Ilios' },
    { t: 0, name: 'roster_0', value: { is_local: true, hero_name: 'ANA', kills: 1, deaths: 1, assists: 1 } },
    { t: 600000, name: 'match_outcome', value: outcome }
  ]
});

beforeEach(t => {
  saved = new Map();
  reads = 0;
  storage.clear();
  globalThis.indexedDB = { open };
  globalThis.localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)) };
  globalThis.fetch = async path => ({
    ok: true, json: async () => path.endsWith('heroes.json') ? { traits: { Ana: { role: 'Support' } }, mapModes: { Ilios: 'Control' } } : { heroes: {} }
  });
});

test('reads the matches again only when one was saved or deleted', async () => {
  await saveMatch(match(1, 'victory'));
  assert.deepEqual((await loadStats()).matches.map(({ result }) => result), ['victory']);
  assert.equal((await loadStats()).matches.length, 1);
  assert.equal(reads, 1, 'nothing changed');
  await saveMatch(match(2, 'defeat'));
  assert.deepEqual((await loadStats()).matches.map(({ result }) => result), ['victory', 'defeat']);
  // The final score arrives after the match was saved for the first time
  await saveMatch(match(2, 'draw'));
  assert.deepEqual((await loadStats()).matches.map(({ result }) => result), ['victory', 'draw']);
  await deleteMatches();
  const { matches, hasMatches } = await loadStats();
  assert.deepEqual([matches, hasMatches], [[], false]);
});
