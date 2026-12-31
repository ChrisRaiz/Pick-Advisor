import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cover, rowMotion } from './scene-motion.ts';

test('a hero stands still at the bottom and moves most at the top', () => {
  const moves = Array.from({ length: 200 }, (_, i) => i / 10);
  const most = height => Math.max(...moves.map(time => Math.abs(rowMotion(height, time, 0).x)));

  assert.equal(most(0), 0);
  assert.ok(most(0.5) > 0 && most(1) > most(0.5));
  assert.ok(most(1) < 6, 'more than a few pixels looks like a flag in the wind');
});

test('rows never fold over each other while breathing', () => {
  for (let time = 0; time < 20; time += 0.1) {
    for (let row = 0; row < 540; row += 4) {
      const next = rowMotion((row + 4) / 540, time, 0).y - rowMotion(row / 540, time, 0).y;

      assert.ok(Math.abs(next) < 1);
    }
  }
});

test('a picture covers the box without being stretched', () => {
  const { x, y, width, height } = cover(1500, 713, 1268, 540, 0.6, 0.18);

  assert.ok(Math.abs(width / height - 1500 / 713) < 0.001);
  assert.ok(x <= 0 && y <= 0 && x + width >= 1268 && y + height >= 540);
});
