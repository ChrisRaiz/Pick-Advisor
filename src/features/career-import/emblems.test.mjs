import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rankText, sameEmblem, sameRanks } from './emblems.ts';

// Measured in pictures of the game, in both columns of the table
const pale = [[165, 203, 191], [167, 209, 190], [163, 208, 188]];
const bright = [[71, 195, 150], [82, 198, 156], [62, 206, 149]];

test('tells emblems apart by colour', () => {
  assert.ok(pale.every(a => pale.every(b => sameEmblem(a, b))));
  assert.ok(bright.every(a => bright.every(b => sameEmblem(a, b))));
  assert.ok(pale.every(a => bright.every(b => !sameEmblem(a, b))));
});

test('names only a tier whose emblem is known', () => {
  assert.equal(rankText({ division: 3, colour: bright[1] }), 'Emerald 3');
  assert.equal(rankText({ division: 4, colour: pale[0] }), undefined, 'the player has to say');
  assert.equal(rankText({ division: 4, colour: [220, 30, 30] }), undefined);
});

test('compares ranks by division and emblem, not exact colour', () => {
  const ranks = (division, colour) => ({ Damage: { final: { division, colour } } });
  assert.ok(sameRanks(ranks(3, bright[0]), ranks(3, bright[1])));
  assert.ok(!sameRanks(ranks(3, bright[0]), ranks(4, bright[0])));
  assert.ok(!sameRanks(ranks(3, bright[0]), ranks(3, pale[0])));
  assert.ok(!sameRanks(ranks(3, bright[0]), {}) && !sameRanks({}, ranks(3, bright[0])));
  assert.ok(sameRanks({}, {}));
});
