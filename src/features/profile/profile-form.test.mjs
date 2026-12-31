import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formFrom, profileFrom } from './profile-form.ts';

const kHeroes = ['Ana', 'Mei', 'Reaper'];
const saved = {
  format: '6v6', ranks: { Tank: 'Gold' }, heroes: ['Reaper'], career: { Reaper: { games: 10, wins: 6 }, Mei: { games: 0, wins: 0 } },
  hours: { Ana: 3 }, stats: { Ana: {} }, statsAt: 5, savedAt: 7
};
const kNow = 100;
const save = (form, more = {}) => profileFrom(form, { saved, seasonRanks: {}, now: kNow, ...more });

test('saving an unchanged form keeps everything', () => {
  const { profile } = save(formFrom(saved, kHeroes));

  assert.deepEqual(profile, { ...saved, hoursAt: 7 }, 'the hours are as old as the answers they were saved with');
});

test('a changed total brings the totals up to date', () => {
  const form = formFrom(saved, kHeroes);

  form.heroes.Reaper.games = ' 12 ';
  const { profile } = save(form);

  assert.deepEqual(profile.career.Reaper, { games: 12, wins: 6 });
  assert.equal(profile.savedAt, kNow);
});

test('an empty rank or an unticked hero is left out', () => {
  const form = formFrom(saved, kHeroes);

  form.ranks.Tank = '';
  form.heroes.Reaper.played = false;
  const { profile } = save(form);

  assert.deepEqual([profile.ranks, profile.heroes, profile.career], [{}, [], { Mei: { games: 0, wins: 0 } }]);
});

test('wrong numbers name the hero and save nothing', () => {
  const form = formFrom(null, kHeroes);

  form.heroes.Ana = { played: true, games: '3', wins: '4' };
  const { profile, hero, problem } = save(form);

  assert.equal(profile, undefined);
  assert.deepEqual([hero, problem], ['Ana', 'there are more wins than games']);
});

test('an import replaces the hours and averages it read, and keeps the rest', () => {
  const form = formFrom(saved, kHeroes);
  const read = save(form, { imported: { hours: { Mei: 9 }, stats: {} } }).profile;

  assert.deepEqual([read.hours, read.hoursAt], [{ Mei: 9 }, kNow]);
  assert.deepEqual([read.stats, read.statsAt], [{ Ana: {} }, 5]);
  assert.equal(read.savedAt, kNow, 'the totals are new even when they are the same');
});

test('season ranks are only saved when there are some', () => {
  const ranks = { current: { Tank: { final: 'Gold 2' } } };

  assert.equal('seasonRanks' in save(formFrom(saved, kHeroes)).profile, false);
  assert.deepEqual(save(formFrom(saved, kHeroes), { seasonRanks: ranks }).profile.seasonRanks, ranks);
});
