import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matchStats } from '../stats/match-stats.ts';
import { endOf, HistoryImport, readAgo, readLength, readOutcome } from './match-history.ts';

const kMinute = 60000;
const kDay = 1440 * kMinute;
const now = new Date(2026, 11, 27, 17, 50).getTime();
const heroes = ['Vendetta', 'Reaper', 'Ana'];

const row = (part = {}) => ({
  map: 'Oasis', queue: 'ROLE_QUEUE', ago: [13 * kMinute, 14 * kMinute], seconds: 931, result: 'defeat', score: [1, 2], middle: 34, ...part
});
const list = (rows, part = {}) => ({ kind: 'list', isReports: true, isAtBottom: true, rows, ...part });
const summary = (part = {}) => ({
  kind: 'summary', map: 'Oasis', score: [1, 2], date: '12/27/26 - 17:37', seconds: 901,
  heroes: [{ hero: 'Vendetta', seconds: 818, share: 100 }], eliminations: 27, assists: 2, deaths: 12, ...part
});
const totals = (part = {}) => ({
  kind: 'totals', eliminations: 27, assists: 2, deaths: 12, damage: 11360, healing: 562, mitigation: 606, ...part
});

// Every page has to read the same twice
function play(pages, records = []) {
  const history = new HistoryImport(heroes, records);

  pages.forEach(page => { history.read(page, now); history.read(page, now); });

  return history;
}

test('reads how long ago a match was and how long it took', () => {
  assert.deepEqual(readAgo('13 MINUTES AGO - 15:31'), [13 * kMinute, 14 * kMinute]);
  assert.deepEqual(readAgo('1 WEEK AGO - 15:02'), [7 * kDay, 14 * kDay]);
  assert.equal(readAgo('wee AGO - or'), undefined);
  assert.equal(readLength('13 MINUTES AGO - 15:31'), 931);
  assert.equal(readLength('- GAME LENGTH: 15:01'), 901);
  assert.equal(readLength('1 WEEK AGO'), undefined);
});

test('reads the result and score of a row', () => {
  assert.deepEqual(readOutcome('DEFEAT! | 1-2'), { result: 'defeat', score: [1, 2] });
  assert.deepEqual(readOutcome('VICTORY! I 4-3'), { result: 'victory', score: [4, 3] });
  assert.deepEqual(readOutcome('DRAW! | 0-0'), { result: 'draw', score: [0, 0] });
  assert.equal(readOutcome('DEFEAT! | 2-1'), undefined, 'a score that contradicts the result was misread');
  assert.equal(readOutcome('EE'), undefined);
});

test('a date is read the way that fits how long ago the match was', () => {
  const at = new Date(2026, 11, 11, 12, 0).getTime();

  assert.equal(endOf('12/27/26 - 17:37', now), new Date(2026, 11, 27, 17, 37).getTime());
  assert.equal(endOf('27/12/26 - 17:37', now), new Date(2026, 11, 27, 17, 37).getTime());
  assert.equal(endOf('10/12/26 - 11:00', at, [kDay, 2 * kDay]), new Date(2026, 11, 10, 11, 0).getTime());
  assert.equal(endOf('12/10/26 - 11:00', at, [kDay, 2 * kDay]), new Date(2026, 11, 10, 11, 0).getTime());
  assert.equal(endOf('12/27/26 - 5:37 PM', now), new Date(2026, 11, 27, 17, 37).getTime());
  assert.equal(endOf('13/27/26 - 17:37', now), undefined);
});

test('guides from the menu to the first ranked match', () => {
  const title = pages => play(pages).step().title;

  assert.equal(title([null]), 'Open your match history');
  assert.equal(title([{ kind: 'profile' }]), 'Open History');
  assert.equal(title([list([], { isReports: false })]), 'Choose Game Reports');
  assert.equal(title([list([row({ map: 'Ilios', queue: undefined, seconds: 400 }), row({ middle: 107 })])]), 'Open Oasis');
});

test('a match is read from its report, with damage once All Heroes is opened', () => {
  const history = play([list([row()]), summary()]);

  assert.equal(history.step().title, 'Open Personal');
  assert.equal(history.step().canFinish, true);

  const [short] = history.result();
  const end = new Date(2026, 11, 27, 17, 37).getTime();

  assert.equal(short.endedAt, end);
  assert.equal(short.startedAt, end - 901000);
  assert.equal(short.isImported, true);

  history.read(totals(), now);
  history.read(totals(), now);
  assert.equal(history.step().title, 'Go back to the list');

  const [stats] = matchStats(history.result(), heroes, { Oasis: 'Control' });

  assert.deepEqual({ ...stats, minutes: Math.round(stats.minutes * 60) }, {
    startedAt: end - 901000, map: 'Oasis', mode: 'Control', result: 'defeat', hero: 'Vendetta', heroes: ['Vendetta'],
    minutes: 818, kills: 27, deaths: 12, assists: 2, damage: 11360, healing: 562, mitigation: 606
  });
});

test('two heroes keep their own play time, the longest first', () => {
  const shown = summary({ heroes: [{ hero: 'Ana', seconds: 200, share: 24 }, { hero: 'Reaper', seconds: 618, share: 76 }] });
  const [match] = play([list([row()]), shown]).result();

  assert.deepEqual(matchStats([match], heroes, {})[0].heroes, ['Reaper', 'Ana']);
});

test('heroes further down are added once they show', () => {
  const first = summary({ heroes: [{ hero: 'Reaper', seconds: 618, share: 76 }] });
  const history = play([list([row()]), first]);

  assert.equal(history.step().title, 'Show the other heroes');
  assert.equal(history.result().length, 0);

  const more = summary({ heroes: [{ hero: 'Ana', seconds: 200, share: 24 }] });

  history.read(more, now);
  history.read(more, now);
  assert.equal(history.result().length, 1);
});

test('totals of another match are not mixed in', () => {
  const history = play([list([row()]), summary(), totals({ eliminations: 5 })]);

  assert.equal(history.step().title, 'Open Summary');
  assert.equal(matchStats(history.result(), heroes, {})[0].damage, undefined);
});

test('a match that is not ranked, or was never seen in the list, is left out', () => {
  assert.equal(play([list([row({ queue: undefined })]), summary()]).result().length, 0);
  assert.equal(play([summary()]).result().length, 0);
  assert.equal(play([summary(), list([row()])]).result().length, 1, 'the list can come later');
});

test('nothing counts until two pictures agree', () => {
  const history = play([list([row()])]);

  history.read(summary({ eliminations: 21 }), now);
  history.read(summary(), now);
  assert.equal(history.result().length, 0);
  assert.equal(history.step().title, 'Hold still');
});

test('a match the app recorded is marked and not imported again', () => {
  const end = new Date(2026, 11, 27, 17, 37, 18).getTime();
  const recorded = {
    startedAt: end - 971000, endedAt: end,
    entries: [{ t: 0, name: 'map', value: '1694' }, { t: 1, name: 'match_outcome', value: 'defeat' }]
  };
  const history = play([list([row()])], [recorded]);

  assert.equal(history.step().title, 'All done');
  assert.deepEqual(history.step().statRows, [{ text: 'Already here', middle: 34, isRead: true }]);

  history.read(summary(), now);
  history.read(summary(), now);
  assert.equal(history.result().length, 0);
});

test('an imported match can be read again, to add what was skipped', () => {
  const [earlier] = play([list([row()]), summary()]).result();
  const again = play([list([row()]), summary(), totals()], [earlier]);

  assert.equal(again.result()[0].startedAt, earlier.startedAt);
});

test('scrolls on once every match on screen is read, and ends at the bottom', () => {
  const pages = isAtBottom => [list([row()]), summary(), list([row()], { isAtBottom })];

  assert.equal(play(pages(false)).step().title, 'Scroll down');
  assert.equal(play(pages(true)).step().title, 'All done');
});

test('the Teams page is never read', () => {
  assert.equal(play([list([row()]), { kind: 'teams' }]).step().title, 'Open Summary');
});
