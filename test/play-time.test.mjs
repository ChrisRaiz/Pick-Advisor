import assert from 'node:assert/strict';
import { test } from 'node:test';
import { heroMinutes, hoursNow } from '../src/play-time.ts';

const heroes = ['Lúcio', 'Sierra', 'Vendetta'];
const minute = 60000;
const on = (at, hero, is_local = true) => ({ t: at * minute, name: 'roster_9', value: { hero_name: hero, is_local } });
const match = (startedAt, length, ...entries) =>
  ({ startedAt, endedAt: length === null ? null : startedAt + length * minute, entries });

test('splits a match between the heroes the player used', () => {
  const played = match(0, 25, on(1, 'VENDETTA'), on(2, 'LUCIO', false), on(5, 'VENDETTA'), on(13, 'SIERRA'), on(17, 'VENDETTA'));
  assert.deepEqual(heroMinutes(played, heroes), { Vendetta: 20, Sierra: 4 });
});

test('a match that was cut short counts up to the last thing recorded', () => {
  const cut = match(0, null, on(1, 'LÚCIO'), { t: 4 * minute, name: 'kill_feed', value: {} });
  assert.deepEqual(heroMinutes(cut, heroes), { Lúcio: 3 });
});

test('counts no time without a known hero, or after the match ended', () => {
  assert.deepEqual(heroMinutes(match(0, 5, on(1, '')), heroes), {});
  assert.deepEqual(heroMinutes(match(0, 5, on(1, 'SIERRA'), on(6, 'VENDETTA')), heroes), { Sierra: 4 });
});

test('play time grows from the imported hours, without counting earlier matches again', () => {
  const profile = { hours: { Vendetta: 9, Sierra: 0.75 }, hoursAt: 1000, savedAt: 5000 };
  const matches = [match(500, 60, on(0, 'VENDETTA')), match(2000, 60, on(0, 'VENDETTA'), on(30, 'SIERRA'))];
  assert.deepEqual(hoursNow(profile, matches, heroes), { Vendetta: 9.5, Sierra: 1.25 });
  assert.deepEqual(profile.hours, { Vendetta: 9, Sierra: 0.75 }, 'the import itself stays as it was');
});

test('without an import, only recorded matches count', () => {
  assert.deepEqual(hoursNow(null, [match(0, 30, on(0, 'SIERRA'))], heroes), { Sierra: 0.5 });
  assert.deepEqual(hoursNow({ savedAt: 5000 }, [match(0, 30, on(0, 'SIERRA'))], heroes), { Sierra: 0.5 });
});
