import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rankEmblem, slug } from './art.ts';

test('names of heroes and maps become file names', () => {
  assert.deepEqual(['D.Va', 'Soldier: 76', 'Torbjörn', 'Wrecking Ball', "King's Row", 'Watchpoint: Gibraltar', 'Route 66'].map(slug),
    ['dva', 'soldier-76', 'torbjorn', 'wrecking-ball', 'kings-row', 'watchpoint-gibraltar', 'route-66']);
});

test('a rank with or without a division shows the emblem of its tier', () => {
  assert.deepEqual(['Emerald 4', 'Gold', 'Grandmaster+'].map(rankEmblem),
    ['art/ranks/emerald.webp', 'art/ranks/gold.webp', 'art/ranks/grandmaster.webp']);
});
