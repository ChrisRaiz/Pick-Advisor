import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alignRows, bansFrom, closestName, scoreFits } from '../src/screen-text.ts';

const heroes = ['Ana', 'Anran', 'D.Va', 'Junker Queen', 'Lúcio', 'Mei', 'Ramattra', 'Soldier: 76', 'Zarya'];
const maps = ['Grímsvötn', 'New Junk City', 'New Queen Street', 'Runasapi', 'Watchpoint: Gibraltar'];

// The texts are what the reader returned for real pictures of the game
test('finds the map in text that also holds the game mode', () => {
  assert.equal(closestName('NEW QUEEN STREET\nPUSH', maps), 'New Queen Street');
  assert.equal(closestName("'WATCHPOINT: GIBRALTAR |\nESCORT | © |", maps), 'Watchpoint: Gibraltar');
  assert.equal(closestName('GRIMSVOTN\nESCORT | ©', maps), 'Grímsvötn');
});

test('forgives a wrong letter in longer names', () => {
  assert.equal(closestName('(9) RAMATIRA', heroes), 'Ramattra');
  assert.equal(closestName('BRUNASAPI', maps), 'Runasapi');
});

test('does not mix up names that contain similar letters', () => {
  assert.equal(closestName('(1) ANRAN', heroes), 'Anran');
  assert.equal(closestName('ANA', heroes), 'Ana');
  assert.equal(closestName('SOLDIER: 76', heroes), 'Soldier: 76');
  assert.equal(closestName('D.VA', heroes), 'D.Va');
});

test('gives nothing for unreadable or unknown text', () => {
  assert.equal(closestName('', heroes), undefined);
  assert.equal(closestName('[OL]', heroes), undefined);
  assert.equal(closestName('BRAND NEW HERO', heroes), undefined);
  assert.equal(closestName('PLAY', maps), undefined);
});

test('rejects a score that contradicts the result', () => {
  assert.equal(scoreFits([0, 1], 'defeat'), true);
  assert.equal(scoreFits([4, 1], 'defeat'), false);
  assert.equal(scoreFits([2, 1], 'victory'), true);
  assert.equal(scoreFits([1, 2], 'victory'), false);
  assert.equal(scoreFits([3, 3], 'draw'), true);
});

test('leaves out ban slots that stayed empty', () => {
  // An empty slot shows a symbol that reads as two letters
  assert.deepEqual(bansFrom(['Mei', undefined, 'Ana', 'Zarya'], ['', 'So', '', '']), ['Mei', 'Ana', 'Zarya']);
  assert.deepEqual(bansFrom(['Mei', 'Ana', 'Zarya', 'D.Va'], ['', '', '', '']), ['Mei', 'Ana', 'Zarya', 'D.Va']);
});

test('gives no bans when a name was not readable or none have appeared', () => {
  assert.equal(bansFrom(['Mei', undefined, 'Ana', 'Zarya'], ['', '~~ (@JOREA', '', '']), null);
  assert.equal(bansFrom([undefined, undefined, undefined, undefined], ['So', 'So', 'So', 'So']), null);
});

test('puts misplaced text back on its evenly spaced row', () => {
  const rows = alignRows([20, 79.5, 140, 197.5, 264, 316.25], 59.25);
  rows.forEach((row, i) => assert.ok(Math.abs(row - 20 - i * 59.25) < 2, `row ${i} at ${row}`));
  assert.deepEqual(alignRows([], 59.25), []);
});
