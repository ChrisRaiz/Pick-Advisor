import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rankText, sameEmblem, sameRanks, tierOf } from './emblems.ts';

// Measured in pictures of the game, in both columns of the table
const pale = [[142, 194, 175], [139, 200, 173], [138, 198, 171]];
const bright = [[20, 185, 123], [5, 199, 123], [22, 184, 124]];

test('tells emblems apart by colour', () => {
  assert.ok(pale.every(a => pale.every(b => sameEmblem(a, b))));
  assert.ok(bright.every(a => bright.every(b => sameEmblem(a, b))));
  assert.ok(pale.every(a => bright.every(b => !sameEmblem(a, b))));
});

test('names the tier whose emblem is closest', () => {
  assert.equal(rankText({ division: 3, colour: bright[1] }), 'Emerald 3');
  assert.equal(rankText({ division: 4, colour: pale[0] }), 'Platinum 4');
  assert.equal(rankText({ division: 4, colour: [220, 30, 30] }), undefined, 'the player has to say');
});

test('tells every tier from the others', () => {
  // The game's list of tiers, lowest first, measured apart from the rank table
  const seen = {
    Bronze: [190, 112, 80], Silver: [176, 179, 183], Gold: [201, 153, 61], Platinum: [137, 197, 171], Emerald: [9, 198, 124],
    Diamond: [86, 144, 219], Master: [125, 211, 92], Grandmaster: [125, 102, 232], Champion: [181, 111, 230]
  };

  Object.entries(seen).forEach(([tier, colour]) => {
    assert.equal(tierOf(colour), tier);
    assert.equal(tierOf(colour.map(value => value + 12)), tier, `a lighter picture of ${tier}`);
  });
});

test('compares ranks by division and emblem, not exact colour', () => {
  const ranks = (division, colour) => ({ Damage: { final: { division, colour } } });
  assert.ok(sameRanks(ranks(3, bright[0]), ranks(3, bright[1])));
  assert.ok(!sameRanks(ranks(3, bright[0]), ranks(4, bright[0])));
  assert.ok(!sameRanks(ranks(3, bright[0]), ranks(3, pale[0])));
  assert.ok(!sameRanks(ranks(3, bright[0]), {}) && !sameRanks({}, ranks(3, bright[0])));
  assert.ok(sameRanks({}, {}));
});
