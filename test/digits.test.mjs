import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kDigitShapes, kShapeHeight, kShapeWidth, kUnitShapes, readMinutes, readNumber, readStat } from '../src/digits.ts';

// A picture of the text, drawn from the known shapes and spaced like the game does
function draw(text, scale = 1) {
  const known = { ...kUnitShapes, ...kDigitShapes };
  const columns = [];
  const blank = count => { for (let i = 0; i < count * scale; i++) columns.push(new Array(kShapeHeight).fill(0)); };
  blank(4);
  for (const c of text) {
    if (c === ' ') { blank(4); continue; }
    for (let x = 0; x < kShapeWidth; x++) {
      const column = Array.from({ length: kShapeHeight }, (_, y) => known[c][y * kShapeWidth + x] / 9);
      if (column.some(cell => cell >= 0.5)) for (let i = 0; i < scale; i++) columns.push(column);
    }
    blank(2);
  }
  blank(3);
  const width = columns.length;
  const height = (kShapeHeight + 8) * scale;
  const pixels = new Array(width * height).fill(0);
  columns.forEach((column, x) => {
    for (let y = 0; y < kShapeHeight * scale; y++) pixels[(y + 4) * width + x] = column[Math.floor(y / scale)];
  });
  return { width, height, pixels };
}

test('reads numbers of any length, with and without a percent sign', () => {
  for (const text of ['6', '0', '10', '173', '4598', '2%', '100%']) {
    assert.equal(readNumber(draw(text)), text);
    assert.equal(readNumber(draw(text, 2)), text, 'larger, as when the mouse is over the row');
  }
});

test('gives nothing rather than guessing when a part is not a digit', () => {
  const blob = draw('88');
  for (let x = 0; x < 20; x++) for (let y = 4; y < 16; y++) blob.pixels[y * blob.width + x] = 1;
  assert.equal(readNumber(blob), '');
  assert.equal(readNumber({ width: 20, height: 20, pixels: new Array(400).fill(0) }), '');
});

test('ignores specks and thin lines beside the number', () => {
  const picture = draw('32');
  picture.pixels[0] = 1;
  for (let x = 0; x < picture.width; x++) picture.pixels[(picture.height - 1) * picture.width + x] = 0;
  picture.pixels[picture.width * 2 - 1] = 1;
  assert.equal(readNumber(picture), '32');
});

test('ignores the bright background past the end of the row', () => {
  const picture = draw('10');
  for (let y = 0; y < picture.height; y++) picture.pixels[y * picture.width + picture.width - 2] = 1;
  assert.equal(readNumber(picture), '10');
});

test('reads hours and minutes as minutes, and counts seconds as none', () => {
  assert.equal(readMinutes(draw('9 HS')), '540');
  assert.equal(readMinutes(draw('1045 HS')), '62700');
  assert.equal(readMinutes(draw('47 MS')), '47');
  assert.equal(readMinutes(draw('5 SS')), '0');
  // The game leaves as much room after a 1 as before the unit, and a 3 or 5 looks like an S
  for (const time of ['13', '15', '19', '11']) {
    assert.equal(readMinutes(draw(`${time[0]} ${time[1]} MS`)), time);
    assert.equal(readMinutes(draw(`${time[0]} ${time[1]} HS`)), String(time * 60));
  }
  assert.equal(readMinutes(draw('0')), '0');
  assert.equal(readMinutes(draw('47')), '', 'the unit is missing');
});

test('reads a digit that sits between two rows of pixels', () => {
  // The 2 beside Juno in a scrolled list, which was once left out
  const cells = '000078700000004999996000009950499000009900099300000000099200000000099000' +
    '000000995000000008990000000069900000000399000000000999999900008888888800';
  const [width, height] = [kShapeWidth + 8, kShapeHeight + 8];
  const pixels = new Array(width * height).fill(0);
  Array.from(cells).forEach((cell, i) => {
    pixels[(Math.floor(i / kShapeWidth) + 4) * width + i % kShapeWidth + 4] = cell / 9;
  });
  assert.equal(readNumber({ width, height, pixels }), '2');
});

// Small marks on the line the digits stand on: a dot, a comma that hangs below it, and a colon
function drawStat(text) {
  const digits = draw(text.replace(/[.,:]/g, ' '), 2);
  const { width, pixels } = digits;
  let at = 0;
  const isEmpty = x => { for (let y = 0; y < digits.height; y++) if (pixels[y * width + x] >= 0.5) return false; return true; };
  const bottom = 4 + kShapeHeight * 2;
  const fill = (x, from, to) => { for (let y = from; y < to; y++) for (let i = 0; i < 4; i++) pixels[y * width + x + i] = 1; };
  for (const c of text) {
    while (isEmpty(at)) at++;
    if (/[.,:]/.test(c)) {
      // The empty stretch before this digit has room for the mark
      const x = at - 8;
      if (c === '.') fill(x, bottom - 4, bottom);
      if (c === ',') fill(x, bottom - 4, bottom + 4);
      if (c === ':') { fill(x, bottom - 4, bottom); fill(x, bottom - 15, bottom - 11); }
      continue;
    }
    while (at < width && !isEmpty(at)) at++;
  }
  return digits;
}

test('reads averages with their decimal point, thousands and times', () => {
  for (const [text, value] of [['18.55', '18.55'], ['2.50', '2.50'], ['9,330', '9330'], ['221', '221'], ['01:05', '01:05'], ['55%', '55%']]) {
    assert.equal(readStat(drawStat(text)), value);
  }
  assert.equal(readStat({ width: 20, height: 20, pixels: new Array(400).fill(0) }), '', 'nothing there');
});
