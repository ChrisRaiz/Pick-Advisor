import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cover, edgesOf, mix, rowMotion, turn } from './scene-motion.ts';

test('a hero stands still at the bottom and moves most at the top', () => {
  const moves = Array.from({ length: 200 }, (_, i) => i / 10);
  const most = height => Math.max(...moves.map(time => Math.abs(rowMotion(height, time).x)));

  assert.equal(most(0), 0);
  assert.ok(most(0.5) > 0 && most(1) > most(0.5));
  assert.ok(most(1) < 6, 'more than a few pixels looks like a flag in the wind');
});

test('rows never fold over each other while breathing', () => {
  for (let time = 0; time < 20; time += 0.1) {
    for (let row = 0; row < 540; row++) {
      assert.ok(Math.abs(rowMotion((row + 1) / 540, time).y - rowMotion(row / 540, time).y) < 0.5);
    }
  }
});

test('a picture covers the box without being stretched', () => {
  const { x, y, width, height } = cover(1500, 713, 1268, 540, 0.6, 0.18);

  assert.ok(Math.abs(width / height - 1500 / 713) < 0.001);
  assert.ok(x <= 0 && y <= 0 && x + width >= 1268 && y + height >= 540);
});

test('mixes two colours, each of their four parts by itself', () => {
  assert.equal(mix(0xff204080, 0xff204080, 77), 0xff204080);
  assert.equal(mix(0x00000000, 0xff804020, 0), 0);
  assert.equal(mix(0x00000000, 0x80402010, 128) >>> 0, 0x40201008);
});

// One row, with colours that aren't see-through
const solid = colours => colours.map(colour => colour + 0xff000000);
const row = (values, near) => {
  const colours = Uint32Array.from(solid(values));

  return { width: values.length, height: 1, colours, near: Uint8Array.from(near), edges: edgesOf(colours, values.length, 1) };
};

test('finds where each row starts and ends', () => {
  const some = 0xff000000;

  assert.deepEqual([...edgesOf(Uint32Array.from([0, some, some, 0, 0, 0, 0, some]), 4, 2)], [1, 2, 3, 3]);
});

test('nothing changes while a hero faces straight ahead', () => {
  const picture = row([1, 2, 3, 4, 5, 6], [0, 0, 0, 255, 255, 255]);
  const out = new Uint32Array(6);

  turn(picture, out, () => ({ x: 0, y: 0, wider: 0, turned: 0 }));
  assert.deepEqual([...out], solid([1, 2, 3, 4, 5, 6]));
});

test('turning moves near parts one way and far parts the other', () => {
  const picture = row([10, 20, 30, 40, 50, 60, 70, 80], [0, 0, 0, 0, 255, 255, 255, 255]);
  const out = new Uint32Array(8);

  turn(picture, out, () => ({ x: 0, y: 0, wider: 0, turned: 2 }));
  assert.equal(out[6], 0xff000000 + 60, 'near parts went right by one');
  assert.equal(out[1], 0xff000000 + 30, 'far parts went left by one');
});
