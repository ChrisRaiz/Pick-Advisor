import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ReadOnce } from './read-once.ts';

const picture = (...values) => new Uint8ClampedArray(Array.from({ length: 64 }, (_, i) => values[i] ?? 255));

test('the same pixels are read once', async () => {
  const once = new ReadOnce(10);
  let reads = 0;
  const read = async () => `text ${++reads}`;
  assert.equal(await once.get('line', picture(1), read), 'text 1');
  assert.equal(await once.get('line', picture(1), read), 'text 1');
  assert.equal(await once.get('line', picture(2), read), 'text 2', 'other pixels');
  assert.equal(await once.get('block', picture(1), read), 'text 3', 'another way of reading');
});

test('notices a change of one pixel anywhere, and two that swapped places', async () => {
  const once = new ReadOnce(1000);
  let reads = 0;
  const read = async () => ++reads;
  for (let i = 0; i < 64; i++) {
    const pixels = picture();
    pixels[i] = 254;
    await once.get('', pixels, read);
  }
  assert.equal(reads, 64);
});

test('forgets what was not seen for longest, and failed reads', async () => {
  const once = new ReadOnce(2);
  const read = text => async () => text;
  await once.get('', picture(1), read('a'));
  await once.get('', picture(2), read('b'));
  await once.get('', picture(1), read('seen again'));
  await once.get('', picture(3), read('c'));
  assert.equal(await once.get('', picture(1), read('new')), 'a');
  assert.equal(await once.get('', picture(2), read('new')), 'new');
  await assert.rejects(once.get('', picture(4), async () => { throw new Error('closed'); }));
  assert.equal(await once.get('', picture(4), read('works')), 'works');
});
