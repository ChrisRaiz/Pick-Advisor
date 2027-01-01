import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapName } from './maps.ts';

test('names a map from the ID the game reports', () => {
  assert.equal(mapName('212'), "King's Row");
  assert.equal(mapName(212), "King's Row");
});

test('stages and seasonal versions count as the same map', () => {
  assert.equal(mapName('1850'), 'Ilios');
  assert.equal(mapName('1713'), "King's Row");
});

test('an unlisted or missing ID has no name', () => {
  assert.equal(mapName('999999'), undefined);
  assert.equal(mapName(null), undefined);
  assert.equal(mapName(undefined), undefined);
  assert.equal(mapName(''), undefined);
});

test('an imported match already has the name of its map', () => {
  assert.equal(mapName('Neon Junction'), 'Neon Junction');
});
