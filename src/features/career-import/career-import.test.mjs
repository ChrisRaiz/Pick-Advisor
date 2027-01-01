import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CareerImport as RealImport, listRows, numberText, seasonOf } from './career-import.ts';

// The first picture of a list is its top, unless the test says otherwise
class CareerImport extends RealImport {
  shown = new Set();

  read(page) {
    const list = page && `${page.season} ${page.list}`;
    const isFirst = page && page.lines.length && !this.shown.has(list);
    if (isFirst) this.shown.add(list);
    super.read(isFirst ? { isAtTop: true, ...page } : page);
  }
}

const heroes = ['Ana', 'Anran', 'Ashe', 'Bastion', 'Emre', 'Reaper', 'Sierra', 'Soldier: 76', 'Vendetta'];
const lines = (...texts) => texts.map((text, i) => ({ text, top: 21 + i * 59, bottom: 37 + i * 59 }));
const page = (list, season, ...texts) => ({ isCompetitive: true, season, list, lines: lines(...texts) });
const kWon = 'Games Won';
const kRate = 'Win Percentage';

const values = (read, list) => listRows(read, list, heroes).map(({ hero, value }) => [hero, value]);

// Every row has to read the same in two pictures
function show(career, ...pages) {
  pages.forEach(p => { career.read(p); career.read(p); });
  return career;
}

test('reads hero rows, including stray marks from the picture', () => {
  // Real reader output, where the dashes are the gaps between rows
  const read = [
    { text: 'VENDETTA 61%', top: 81, bottom: 97 }, { text: 'SIERRA i 54%', top: 140, bottom: 156 },
    { text: 'CL —————', top: 175, bottom: 178 }, { text: 'REAPER 45%', top: 199, bottom: 215 }
  ];
  assert.deepEqual(values(read, kRate), [['Vendetta', 61], ['Sierra', 54], ['Reaper', 45]]);
  assert.deepEqual(listRows(read, kRate, heroes).map(row => row.isAfterGap), [true, false, false],
    'the row above Vendetta is missing here');
});

test('does not take the 76 in a name for a number of wins', () => {
  assert.deepEqual(values(lines('SOLDIER: 76'), kWon), []);
  assert.deepEqual(values(lines('SOLDIER: 76 3'), kWon), [['Soldier: 76', 3]]);
});

test('ignores rows from another list and rows cut off by scrolling', () => {
  assert.deepEqual(values(lines('ANA 9 HRS', 'EMRE 32%'), kWon), []);
  assert.deepEqual(values(lines('ANA 12'), kRate), []);
  assert.deepEqual(values([
    { text: 'ANA 12', top: 3, bottom: 14 }, { text: 'EMRE 8', top: 515, bottom: 530 }
  ], kWon), []);
});

test('notices when a row above another could not be read', () => {
  const gaps = (...texts) => listRows(lines(...texts), kWon, heroes).map(row => row.isAfterGap);
  assert.deepEqual(gaps('VENDETTA 30', '?? {}', 'EMRE 1', 'ANA 0'), [false, true, false]);
  assert.deepEqual(gaps('?? {}', 'EMRE 1', 'ANA 0'), [true, false], 'the top hero matters most');
});

test('stops at the first zero, because the list is sorted', () => {
  assert.deepEqual(
    values(lines('VENDETTA 30', 'EMRE 0', 'ANA 0', 'ASHE 0'), kWon), [['Vendetta', 30], ['Emre', 0]]);
  // A zero above a hero with wins was misread
  assert.deepEqual(values(lines('VENDETTA 0', 'EMRE 8', 'ANA 0'), kWon), [['Emre', 8], ['Ana', 0]]);
});

test('tells the current season from earlier ones', () => {
  assert.equal(seasonOf('CURRENT COMPETITIVE SEASON'), 'current');
  assert.equal(seasonOf('2026: SEASON 5'), '20265');
  assert.equal(seasonOf('SEASON 13'), '13');
  assert.equal(seasonOf('ALL COMPETITIVE SEASONS'), undefined);
});

test('works out games from wins and win rate, and adds the seasons together', () => {
  const career = show(new CareerImport(heroes),
    page(kWon, 'current', 'VENDETTA 30', 'SIERRA 10', 'BASTION 0'),
    page(kRate, 'current', 'BASTION 70%', 'VENDETTA 61%', 'SIERRA 50%', 'ANA 0%'),
    page(kWon, '20265', 'VENDETTA 6', 'ANA 0'),
    page(kRate, '20265', 'VENDETTA 50%', 'ANA 0%'));

  assert.deepEqual(career.result(), {
    career: { Vendetta: { games: 49 + 12, wins: 36 }, Sierra: { games: 20, wins: 10 } }, unsure: [], hours: {}, stats: {}, ranks: {},
    zeros: ['Ana', 'Anran', 'Ashe', 'Bastion', 'Emre', 'Reaper', 'Soldier: 76'], hasLastSeason: true
  });
  assert.equal(career.step().title, 'Choose All Modes');
});

test('uses only the earlier season that was shown last', () => {
  const career = show(new CareerImport(heroes),
    page(kWon, '20264', 'ANA 9', 'EMRE 0'), page(kRate, '20264', 'ANA 50%', 'EMRE 0%'),
    page(kWon, '20265', 'ANA 2', 'EMRE 0'), page(kRate, '20265', 'ANA 50%', 'EMRE 0%'));
  assert.deepEqual(career.result().career, { Ana: { games: 4, wins: 2 } });
});

test('keeps a number only once two pictures agree', () => {
  const career = new CareerImport(heroes);
  career.read(page(kWon, 'current', 'ANA 80', 'EMRE 0'));
  career.read(page(kWon, 'current', 'ANA 30', 'EMRE 0'));
  assert.notEqual(career.step().title, 'Choose Win Percentage');
  career.read(page(kWon, 'current', 'ANA 30', 'EMRE 0'));
  assert.equal(career.step().title, 'Choose Win Percentage');
});

test('asks to scroll back when heroes were skipped', () => {
  const career = show(new CareerImport(heroes), page(kWon, 'current', 'VENDETTA 30', 'SIERRA 10'));
  show(career, page(kWon, 'current', 'EMRE 1', 'ANA 0'));
  assert.equal(career.step().title, 'Scroll back up to Sierra');
  assert.equal(career.step().canFinish, false);
  show(career, page(kWon, 'current', 'SIERRA 10', 'REAPER 2', 'EMRE 1', 'ANA 0'));
  assert.equal(career.step().title, 'Choose Win Percentage');
});

test('an unreadable row is retried, then accepted but reported', () => {
  const career = new CareerImport(heroes);
  const bad = page(kWon, 'current', 'VENDETTA 30', '?? {}', 'EMRE 1', 'ANA 0');
  career.read(bad);
  career.read(bad);
  assert.equal(career.step().title, 'Hold still');
  for (let i = 0; i < 6; i++) career.read(bad);
  assert.equal(career.step().title, 'Choose Win Percentage');
  // Sierra has a win rate but its wins were the row that couldn't be read
  show(career, page(kRate, 'current', 'VENDETTA 61%', 'SIERRA 54%', 'EMRE 32%', 'ANA 0%'));
  assert.deepEqual(career.result().unsure, ['Sierra']);
});

test('guides the player one choice at a time', () => {
  const career = new CareerImport(heroes);
  const title = p => { career.read(p); return career.step().title; };
  assert.equal(title(null), 'Open your Career Profile');
  assert.equal(title({ ...page('Hero Skill Rating', 'current'), isCompetitive: false }), 'Choose Competitive');
  assert.equal(title(page('Hero Skill Rating', '20265')), 'Choose Games Won', 'either season can be first');
  assert.equal(title(page('Hero Skill Rating', 'current')), 'Choose Games Won');
  show(career, page(kWon, 'current', 'ANA 3', 'EMRE 0'), page(kRate, 'current', 'ANA 50%', 'EMRE 0%'));
  assert.equal(career.step().title, 'Choose last season');
  assert.equal(title(page('Time Played', undefined)), 'Choose last season');
  assert.equal(career.step().canFinish, true, 'last season is optional, new players have none');
});

test('a hero glimpsed below the zeros does not keep a list open', () => {
  const career = show(new CareerImport(heroes), page(kWon, 'current', 'VENDETTA 30', 'BASTION 0', 'ANA 0'));
  career.read(page(kWon, 'current', 'BASTION 0', 'ANA 0', 'ASHE 6'));
  career.read(page(kWon, 'current', 'BASTION 0', 'ANA 0', 'ASHE 0'));
  assert.equal(career.step().title, 'Choose Win Percentage');
});

test('names a hero that went by too quickly, and forgets one that was never there', () => {
  const career = show(new CareerImport(heroes), page(kWon, 'current', 'VENDETTA 30', 'SIERRA 10'));
  career.read(page(kWon, 'current', 'SIERRA 10', 'REAPER 5', 'EMRE 1'));
  show(career, page(kWon, 'current', 'EMRE 1', 'ANA 0'));
  assert.equal(career.step().title, 'Scroll back up to Reaper');
  show(career, page(kWon, 'current', 'SIERRA 10', 'EMRE 1', 'ANA 0'));
  assert.equal(career.step().title, 'Choose Win Percentage');
});

test('follows the list and season on screen instead of insisting on an order', () => {
  const career = show(new CareerImport(heroes), page(kWon, 'current', 'VENDETTA 30', 'SIERRA 10'));
  career.read(page(kRate, 'current', 'VENDETTA 61%', 'SIERRA 50%', 'ANA 0%'));
  assert.equal(career.step().title, 'Hold still');
  assert.equal(career.step().target, undefined);
  career.read(page(kRate, 'current', 'VENDETTA 61%', 'SIERRA 50%', 'ANA 0%'));
  assert.equal(career.step().title, 'Choose Games Won');
  career.read(page(kWon, '20265', 'ANA 2', 'EMRE 0'));
  assert.equal(career.step().title, 'Hold still');
  assert.equal(career.step().checks.find(check => check.isActive).name, 'Season 5: Games Won');
});

test('shows which visible heroes are read, and says when to scroll', () => {
  const career = new CareerImport(heroes);
  career.read(page(kWon, 'current', 'VENDETTA 30', 'SIERRA 10'));
  assert.deepEqual(career.step().rows.map(row => [row.hero, row.isRead]), [['Vendetta', false], ['Sierra', false]]);
  career.read(page(kWon, 'current', 'VENDETTA 30', 'SIERRA 10'));
  assert.ok(career.step().rows.every(row => row.isRead));
  assert.equal(career.step().title, 'Scroll down');
  assert.match(career.step().text, /Sierra/);
  show(career, page(kWon, 'current', 'SIERRA 10', 'ANA 0', 'ASHE 0'));
  assert.equal(career.step().title, 'Choose Win Percentage');
  assert.deepEqual(career.step().rows.map(row => row.hero), ['Sierra', 'Ana'], 'nothing below the first zero matters');
});

test('knows whether a hero is above or below what the list shows', () => {
  const many = ['Ana', 'Anran', 'Ashe', 'Bastion', 'Cassidy', 'D.Va', 'Echo', 'Emre', 'Freja', 'Genji', 'Hanzo',
    'Juno', 'Kiriko', 'Lifeweaver', 'Mauga', 'Mercy', 'Moira', 'Orisa', 'Pharah', 'Reaper'];
  // Nine rows are visible, and one of them can't be read
  const at = (first, unread) => ({
    ...page(kWon, 'current', ...many.slice(first, first + 9).map((hero, i) =>
      first + i === unread ? '?? {}' : `${hero} ${50 - first - i}`)), isAtTop: first === 0
  });
  const career = show(new CareerImport(many), at(0), at(6, 12));
  assert.equal(career.step().title, 'Hold still', 'the unreadable row is on screen');
  career.read(at(0));
  assert.equal(career.step().title, 'Scroll down to Lifeweaver');
  show(career, at(6, 12));
  career.read(at(11, 12));
  career.read(at(13));
  assert.equal(career.step().title, 'Scroll back up past Lifeweaver');
});

test('asks to scroll up when the unreadable row is just out of view', () => {
  const career = show(new CareerImport(heroes),
    page(kWon, 'current', 'VENDETTA 30', '?? {}', 'EMRE 1', 'ANA 0'));
  show(career, page(kWon, 'current', 'EMRE 1', 'ANA 0'));
  assert.equal(career.step().title, 'Scroll back up past Emre');
  show(career, page(kWon, 'current', 'VENDETTA 30', 'REAPER 4', 'EMRE 1', 'ANA 0'));
  assert.equal(career.step().title, 'Choose Win Percentage');
});

const top = p => ({ ...p, isAtTop: true });

test('forgets a list the game showed briefly while it was loading the real one', () => {
  const career = new CareerImport(heroes);
  career.read(top(page(kWon, 'current', 'ASHE 45', '?? {}', 'VENDETTA 31', 'EMRE 9')));
  show(career, top(page(kWon, 'current', 'VENDETTA 31', 'SIERRA 10', 'EMRE 1', 'BASTION 0')));
  assert.equal(career.step().title, 'Choose Win Percentage');
  assert.equal(career.step().checks[0].heroes, 3);
});

test('starts over when the list it already read turns out to be another one', () => {
  const career = show(new CareerImport(heroes),
    top(page(kWon, 'current', 'ASHE 45', 'VENDETTA 7', 'ANA 0')));
  career.read(top(page(kWon, 'current', 'VENDETTA 31', 'SIERRA 10', 'EMRE 0')));
  assert.equal(career.step().title, 'Hold still', 'one different picture could be a misread');
  career.read(top(page(kWon, 'current', 'VENDETTA 31', 'SIERRA 10', 'EMRE 0')));
  assert.equal(career.step().title, 'Choose Win Percentage');
  show(career, top(page(kRate, 'current', 'VENDETTA 50%', 'SIERRA 50%', 'ASHE 40%', 'EMRE 0%')));
  assert.deepEqual(career.result().career, {
    Vendetta: { games: 62, wins: 31 }, Sierra: { games: 20, wins: 10 }
  });
});

test('starts over when none of the heroes match, but only at the top of the list', () => {
  const old = () => show(new CareerImport(heroes), top(page(kWon, 'current', 'ASHE 45', 'ANA 12')));
  const next = page(kWon, 'current', 'VENDETTA 31', 'EMRE 0');
  assert.equal(show(old(), top(next)).step().title, 'Choose Win Percentage');
  assert.equal(show(old(), next).step().title, 'Scroll back up to Ana');
});

test('one misread at the top does not throw away a finished list', () => {
  const good = top(page(kWon, 'current', 'VENDETTA 30', 'SIERRA 10', 'EMRE 0'));
  const career = show(new CareerImport(heroes), good);
  career.read(top(page(kWon, 'current', 'VENDETTA 80', 'SIERRA 10', 'EMRE 0')));
  career.read(good);
  assert.equal(career.step().title, 'Choose Win Percentage');
  assert.equal(career.step().checks[0].heroes, 2);
});

test('a finished list stays finished while scrolling through the zeros', () => {
  const career = show(new CareerImport(heroes),
    top(page(kWon, 'current', 'VENDETTA 31', 'SIERRA 10', 'EMRE 0', 'ANA 0')));
  for (const below of [['ASHE 0', 'BASTION 0'], ['?? {}', 'BASTION 0'], ['EMRE 0', 'ASHE 6'], ['ASHE 8', 'BASTION 0']]) {
    career.read(page(kWon, 'current', ...below));
    assert.equal(career.step().title, 'Choose Win Percentage', below.join());
    assert.equal(career.step().isReading, false);
  }
  career.read(page(kWon, 'current', 'ASHE 0', 'BASTION 0'));
  assert.deepEqual(career.step().rows.map(row => [row.hero, row.isRead]), [['Ashe', true]]);
});

test('a screen of zeros confirms a zero that was only glimpsed', () => {
  const career = show(new CareerImport(heroes), top(page(kWon, 'current', 'VENDETTA 31', 'SIERRA 10')));
  career.read(page(kWon, 'current', 'SIERRA 10', 'EMRE 0'));
  career.read(page(kWon, 'current', 'ASHE 0', 'BASTION 0'));
  assert.equal(career.step().title, 'Choose Win Percentage');
});

test('zeros do not finish a list when the heroes above them were never shown', () => {
  const zeros = { ...page(kWon, 'current', 'ASHE 0', 'BASTION 0'), isAtTop: false };
  assert.equal(show(new CareerImport(heroes), zeros).step().title, 'Scroll to the top');
  const career = show(new CareerImport(heroes), top(page(kWon, 'current', 'VENDETTA 31', 'SIERRA 10')));
  assert.equal(show(career, zeros).step().title, 'Scroll back up to Sierra');
});

test('the first hero has to line up with the scroll bar at the top', () => {
  const career = show(new CareerImport(heroes), top(page(kWon, 'current', 'ASHE 45', 'ANA 0')));
  // The game scrolls 48 pixels at a time, so the next hero ends up at 32
  const scrolled = top(page(kWon, 'current', 'ANA 0', 'EMRE 0'));
  scrolled.lines.forEach(line => { line.top += 11; line.bottom += 11; });
  assert.equal(show(career, scrolled).step().title, 'Choose Win Percentage');
  assert.equal(career.step().checks[0].heroes, 1);
});

test('lists every hero without a win once the seasons are read completely', () => {
  const career = show(new CareerImport(heroes),
    page(kWon, 'current', 'VENDETTA 30', 'BASTION 0'), page(kRate, 'current', 'VENDETTA 50%'));
  assert.deepEqual(career.result().zeros, [], 'the win rates are not finished');
  show(career, page(kRate, 'current', 'VENDETTA 50%', 'ANA 0%'));
  const others = heroes.filter(hero => hero !== 'Vendetta');
  assert.deepEqual(career.result().zeros, others);
  show(career, page(kWon, '20265', 'EMRE 4', 'SIERRA 2'));
  assert.deepEqual(career.result().zeros, [], 'last season could still show a win');
  show(career, page(kWon, '20265', 'EMRE 4', 'SIERRA 2', 'ANA 0'), page(kRate, '20265', 'EMRE 50%', 'SIERRA 50%', 'ANA 0%'));
  assert.deepEqual(career.result().zeros, others.filter(hero => !['Emre', 'Sierra'].includes(hero)));
});

test('gives up on a hero that stays unreadable on screen, and reports it', () => {
  const career = new CareerImport(heroes);
  career.read(top(page(kWon, 'current', 'VENDETTA 30', 'REAPER 6', 'EMRE 5', 'ANA 0')));
  const bad = top(page(kWon, 'current', 'VENDETTA 30', '?? {}', 'EMRE 5', 'ANA 0'));
  career.read(bad);
  assert.equal(career.step().title, 'Hold still', 'it is on screen, so scrolling would not help');
  for (let i = 0; i < 8; i++) career.read(bad);
  assert.equal(career.step().title, 'Choose Win Percentage');
  assert.ok(career.result().unsure.includes('Reaper'));
});

test('an open menu that hides the list name keeps the guide on the same page', () => {
  const career = new CareerImport(heroes);
  career.read({ isCompetitive: true, season: 'current', list: undefined, lines: [] });
  assert.equal(career.step().title, 'Choose Games Won');
});

const allModes = (list, ...texts) => ({ isCompetitive: false, isAllModes: true, list, lines: lines(...texts) });

test('reads all-time hours after the seasons, as an optional last step', () => {
  const career = show(new CareerImport(heroes),
    page(kWon, 'current', 'VENDETTA 30', 'ANA 0'), page(kRate, 'current', 'VENDETTA 50%', 'ANA 0%'),
    page(kWon, '20265', 'EMRE 4', 'ANA 0'), page(kRate, '20265', 'EMRE 50%', 'ANA 0%'));
  assert.equal(career.step().title, 'Choose All Modes');
  assert.deepEqual(career.result().hours, {});
  career.read(allModes('Hero Skill Rating'));
  assert.equal(career.step().title, 'Choose Time Played');
  show(career, allModes('Time Played', 'ANA 62700', 'VENDETTA 90', 'EMRE 47', 'ASHE 0'));
  assert.equal(career.step().title, 'Open Statistics', 'the hero pages are optional too');
  twice(career, heroPage('Vendetta', 30));
  twice(career, heroPage('Emre', 4, { season: '20265' }));
  assert.equal(career.step().title, 'All done');
  assert.deepEqual(career.result().hours, { Ana: 1045, Vendetta: 1.5, Emre: 0.78 });
});

test('a list without any zero ends at its last hero', () => {
  // One hero more than the list shows, so the count can't tell
  const career = show(new CareerImport([...heroes, 'Mei']), allModes('Time Played', 'ANA 600', 'VENDETTA 540'));
  const end = allModes('Time Played', ...heroes.map(hero => hero === 'Ana' ? 'ANA 600'
    : hero === 'Vendetta' ? 'VENDETTA 540' : `${hero} 47`).sort((a, b) => b.match(/\d+$/) - a.match(/\d+$/)));
  end.lines.forEach((line, i) => { line.top = 23 + i * 59.25; line.bottom = line.top + 14; });
  assert.equal(show(career, end).step().checks[4].done, false, 'the scroll bar is not at the bottom');
  assert.equal(show(career, { ...end, isAtBottom: true }).step().checks[4].done, true);
});

test('writes each number the way the game does', () => {
  assert.equal(numberText('Games Won', 31), '31');
  assert.equal(numberText('Win Percentage', 59), '59%');
  assert.equal(numberText('Time Played', 540), '9 hrs');
  assert.equal(numberText('Time Played', 60), '1 hr');
  assert.equal(numberText('Time Played', 47), '47 min');
  assert.equal(numberText('Time Played', 0), '0');
});

test('goes back to the seasons when the hours were read first', () => {
  const career = show(new CareerImport(heroes), allModes('Time Played', 'ANA 1045', 'EMRE 0'));
  assert.equal(career.step().title, 'Choose Competitive');
  assert.equal(career.step().canFinish, false);
});

test('a menu that covers the numbers does not count as heroes without any', () => {
  const career = show(new CareerImport(heroes), top(page(kWon, 'current', 'VENDETTA 30', 'SIERRA 10')));
  career.read({ ...page(kWon, 'current', 'SIERRA', 'EMRE', 'ANA 0'), isCovered: true });
  assert.equal(career.step().title, 'Hold still');
  assert.equal(career.step().rows.length, 0);
  assert.equal(show(career, page(kWon, 'current', 'SIERRA 10', 'ANA 0')).step().title, 'Choose Win Percentage');
});

test('shows every number read so far, for the live view', () => {
  const career = show(new CareerImport(heroes), page(kWon, 'current', 'VENDETTA 30', 'SIERRA 10', 'ANA 0'));
  assert.deepEqual(career.step().checks[0].values, [['Vendetta', 30], ['Sierra', 10]]);
  assert.equal(career.step().screen, 'Competitive, This season, Games Won');
  career.read(null);
  assert.equal(career.step().screen, '');
});

test('a list opened halfway is not read until its top was shown', () => {
  // The game keeps its scroll position when the player chooses another list
  const career = show(new CareerImport(heroes),
    { ...page(kRate, 'current', 'SIERRA 41%', 'EMRE 28%', 'ANA 0%'), isAtTop: false });
  assert.equal(career.step().title, 'Scroll to the top');
  assert.deepEqual(career.step().rows, [], 'nothing on screen counts yet');
  show(career, { ...page(kRate, 'current', 'VENDETTA 83%', 'SIERRA 41%', 'EMRE 28%', 'ANA 0%'), isAtTop: true });
  assert.equal(career.step().checks[1].heroes, 3);
  assert.equal(career.step().checks[1].done, true);
});

const top3 = (...args) => ({ ...page(...args), isAtTop: true });
const twoSeasons = { ...page(kWon, 'current'), isCovered: true, menu: { name: 'season', options: [
  { name: 'current', area: { x: 0, y: 429 } }, { name: 'current', area: { x: 0, y: 465 } },
  { name: '20265', area: { x: 0, y: 501 } }] } };

test('points at the lower of two current seasons, since the upper one is broken in the game', () => {
  const career = new CareerImport(heroes);
  career.read({ ...twoSeasons, season: '20264', list: 'Hero Level' });
  show(career, page(kWon, '20264', 'ANA 2', 'EMRE 0'), page(kRate, '20264', 'ANA 50%', 'EMRE 0%'));
  career.read({ ...twoSeasons, season: '20264' });
  assert.equal(career.step().target.y, 465);
});

test('asks for the other current season when this one shows no wins, and then reads that', () => {
  const career = show(new CareerImport(heroes), top3(kWon, 'current', 'ANA 0', 'ANRAN 0', 'ASHE 0'));
  assert.equal(career.step().title, 'Choose the lower current season');
  career.read(twoSeasons);
  assert.equal(career.step().target.y, 465);
  show(career, top3(kWon, 'current', 'VENDETTA 30', 'SIERRA 10', 'ANA 0'));
  assert.equal(career.step().title, 'Choose Win Percentage');
  assert.equal(career.step().checks[0].heroes, 2);
});

test('reads nothing from the broken current season, whichever list is open', () => {
  const stale = { ...top3(kWon, 'current', 'VENDETTA 99', 'ANA 0'), isBroken: true };
  const career = show(new CareerImport(heroes), stale);
  assert.equal(career.step().title, 'Choose the lower current season');
  assert.equal(career.step().checks[0].heroes, 0);
  show(career, { ...page('Hero Skill Rating', 'current'), isBroken: true });
  assert.equal(career.step().title, 'Choose the lower current season');
  career.read({ ...twoSeasons, isBroken: true });
  assert.equal(career.step().target.y, 465);
  show(career, top3(kWon, 'current', 'VENDETTA 30', 'ANA 0'));
  assert.deepEqual(career.step().checks[0].values, [['Vendetta', 30]]);
  assert.equal(career.step().title, 'Choose Win Percentage');
});

test('one picture of a page that is still loading does not count as the broken season', () => {
  const career = new CareerImport(heroes);
  career.read({ ...page('Hero Skill Rating', 'current'), isBroken: true });
  assert.equal(career.step().title, 'Choose Games Won');
});

test('a player without wins this season can go on with last season', () => {
  const career = show(new CareerImport(heroes), top3(kWon, 'current', 'ANA 0', 'ANRAN 0'),
    page(kWon, '20265', 'ANA 2', 'EMRE 0'), page(kRate, '20265', 'ANA 50%', 'EMRE 0%'));
  assert.equal(career.step().title, 'Choose All Modes');
});

test('does not count last season twice when the game kept showing its numbers', () => {
  const won = ['VENDETTA 173', 'REAPER 79', 'SIERRA 32', 'ANA 0'];
  const rates = ['VENDETTA 50%', 'REAPER 50%', 'SIERRA 40%', 'ANA 0%'];
  const career = show(new CareerImport(heroes),
    top3(kWon, '20265', ...won), top3(kRate, '20265', ...rates), top3(kWon, 'current', ...won));
  assert.equal(career.step().title, 'Choose the lower current season');
  show(career, top3(kRate, 'current', ...rates));
  assert.equal(career.step().title, 'Choose the lower current season');
  assert.equal(career.result().career.Vendetta.wins, 173);
  show(career, top3(kWon, 'current', 'VENDETTA 31', 'SIERRA 10', 'ANA 0'));
  assert.equal(career.step().title, 'Choose Win Percentage');
});

test('a finished list shows only the heroes that count', () => {
  const career = show(new CareerImport(heroes),
    { ...page(kWon, 'current', 'VENDETTA 30', 'ANA 0'), isAtTop: true });
  career.read({ ...page(kWon, 'current', 'SIERRA 41', 'VENDETTA 30', 'ANA 0'), isAtTop: false });
  assert.deepEqual(career.step().rows.map(({ hero }) => hero), ['Vendetta', 'Ana']);
});

test('points at the option to click once a menu is open', () => {
  const at = y => ({ x: 900, y, width: 280, height: 36 });
  const option = (name, y) => ({ name, area: at(y) });
  const menu = (name, ...options) => ({ ...page(kWon, 'current'), isCovered: true, menu: { name, options } });
  const career = show(new CareerImport(heroes),
    { ...page(kWon, 'current', 'VENDETTA 30', 'ANA 0'), isAtTop: true });

  assert.equal(career.step().isOption, false);
  career.read(menu('list', option('Time Played', 500), option('Games Won', 537), option(kRate, 574)));
  assert.deepEqual([career.step().target, career.step().isOption], [at(574), true]);
  career.read(menu('mode', option('Competitive', 400)));
  assert.equal(career.step().isOption, false, 'another menu is open, so point at the right menu');
  career.read(menu('list', option('Healing Done', 400)));
  assert.equal(career.step().isOption, false, 'the option is scrolled out of view');

  show(career, { ...page(kRate, 'current', 'VENDETTA 50%', 'ANA 0%'), isAtTop: true });
  career.read({ ...menu('season',
    option('current', 429), option('current', 465), option('20265', 501), option('20264', 537)), list: kRate });
  assert.deepEqual(career.step().target, at(501), 'last season is the first one below the current season');
});

const statRows = wins => [
  ['Time Played', '600', ''], ['Games Played', '50', ''], ['Games Won', String(wins), ''], ['Games Lost', '19', ''],
  ['Eliminations', '1200', '20.00'], ['Best Kill Streak', '9', '']
].map(([name, total, average], i) => ({ name, total, average, middle: 24 + i * 44 }));
const heroPage = (hero, wins, extra) =>
  ({ isCompetitive: true, season: 'current', hero, rows: wins === undefined ? [] : statRows(wins), ...extra });
const kRoles = { Vendetta: 'Damage', Reaper: 'Damage', Ana: 'Support', Ashe: 'Damage' };
const twice = (career, shown) => { career.readHero(shown); career.readHero(shown); };

// 30 wins at 61% is 49 games, which the page shows as 30 won and 19 lost, and one draw
function withLists() {
  const career = new CareerImport(Object.keys(kRoles), kRoles);
  return show(career,
    page(kWon, 'current', 'VENDETTA 30', 'REAPER 8', 'ANA 0'), page(kRate, 'current', 'VENDETTA 61%', 'REAPER 50%', 'ANA 0%'));
}

test('asks for each hero page, in the order of the picker', () => {
  const career = withLists();
  career.readHero(heroPage(undefined));
  assert.equal(career.step().title, 'Choose Reaper');
  assert.equal(career.step().page, 'hero');
  career.readHero({ isCompetitive: false, isPicking: true, rows: [] });
  assert.equal(career.step().title, 'Choose Reaper', 'the picker hides the season');
  assert.ok(career.step().target.y > 800, 'points at the hero in the picker');
  twice(career, heroPage('Reaper', 8));
  assert.equal(career.step().title, 'Choose Vendetta');
  const [check] = career.step().checks.filter(({ total }) => total);
  assert.deepEqual([check.heroes, check.total, check.done], [1, 2, false]);
  twice(career, heroPage('Vendetta', 30));
  assert.equal(career.step().title, 'Open Overview', 'last season is still missing');
});

test('uses exact games without draws, when they fit the win rate', () => {
  const career = withLists();
  assert.deepEqual(career.result().career.Reaper, { games: 16, wins: 8 });
  twice(career, heroPage('Vendetta', 30));
  assert.deepEqual(career.result().career.Vendetta, { games: 49, wins: 30 });
  assert.equal(career.result().stats.Vendetta.current.averages.Eliminations, 20);
  // 8 won and 19 lost isn't 50%
  twice(career, heroPage('Reaper', 8));
  assert.deepEqual(career.result().career.Reaper, { games: 16, wins: 8 });
});

test('hero pages need the lists, the right mode and the right season', () => {
  const empty = new CareerImport(Object.keys(kRoles), kRoles);
  empty.readHero(heroPage('Vendetta', 30));
  assert.equal(empty.step().title, 'Open Overview');
  const career = withLists();
  career.readHero(heroPage(undefined, undefined, { isCompetitive: false }));
  assert.equal(career.step().title, 'Choose Competitive');
  career.readHero(heroPage('Vendetta', undefined, { season: '20265' }));
  assert.equal(career.step().title, 'Choose this season');
  career.readHero(heroPage('Vendetta', 31));
  assert.equal(career.step().title, 'Choose the lower current season');
  const option = y => ({ name: 'current', area: { x: 1, y, width: 1, height: 1 } });
  career.readHero(heroPage('Vendetta', undefined, { menu: { name: 'season', options: [option(400), option(436)] } }));
  assert.equal(career.step().title, 'Choose the lower current season');
  assert.equal(career.step().target.y, 436);
});

test('asks for every tank first, then damage, then support', () => {
  const roles = { Ana: 'Support', Ashe: 'Damage', Zarya: 'Tank', 'D.Va': 'Tank' };
  const career = new CareerImport(Object.keys(roles), roles);
  show(career,
    page(kWon, 'current', 'ANA 30', 'ASHE 20', 'ZARYA 9', 'D.VA 4'), page(kRate, 'current', 'ANA 50%', 'ASHE 50%', 'ZARYA 50%', 'D.VA 50%'));
  career.readHero(heroPage(undefined));
  const asked = [['D.Va', 4], ['Zarya', 9], ['Ashe', 20], ['Ana', 30]].map(([hero, wins]) => {
    const { title } = career.step();
    twice(career, heroPage(hero, wins));
    return title;
  });
  assert.deepEqual(asked, ['Choose D.Va', 'Choose Zarya', 'Choose Ashe', 'Choose Ana']);
});

test('hero pages include heroes with a win rate but no win yet', () => {
  const career = new CareerImport(Object.keys(kRoles), kRoles);
  show(career, page(kWon, 'current', 'VENDETTA 30', 'ANA 0'), page(kRate, 'current', 'ASHE 70%', 'VENDETTA 61%', 'ANA 0%'));
  twice(career, heroPage('Vendetta', 30));
  assert.equal(career.step().title, 'Choose Ashe');
  twice(career, heroPage('Ashe', 0));
  assert.equal(career.step().title, 'Open Overview');
  assert.equal(career.result().career.Ashe, undefined);
});

const kGreen = [72, 202, 152];
const ranked = division => ({ Damage: { final: { division, colour: kGreen }, high: { division, colour: kGreen } } });
const seasonMenu = (...names) => ({ name: 'season', options: names.map((name, i) => (
  { name, area: { x: 895, y: 400 + i * 36, width: 280, height: 36 } })) });
const withRanks = (p, division) => ({ ...p, ranks: division ? ranked(division) : {} });

// Everything needed before the older seasons, with their ranks
function untilRanks(wantsRanks = true) {
  const career = new CareerImport(heroes, {}, wantsRanks);
  return show(career,
    withRanks(page(kWon, 'current', 'VENDETTA 30', 'EMRE 0'), 3), withRanks(page(kRate, 'current', 'VENDETTA 60%', 'EMRE 0%'), 3),
    withRanks(page(kWon, '20265', 'VENDETTA 9', 'EMRE 0'), 5), withRanks(page(kRate, '20265', 'VENDETTA 50%', 'EMRE 0%'), 5));
}

test('reads the rank of every season in the menu, but only when asked to', () => {
  assert.equal(untilRanks(false).step().title, 'Choose All Modes');
  assert.deepEqual(untilRanks(false).result().ranks, {});

  const career = untilRanks();
  assert.equal(career.step().title, 'Open the season menu', 'no other season is known yet');
  const open = { ...page(kWon, '20265'), menu: seasonMenu('current', 'current', '20265', '20264', '13') };
  career.read(open);
  assert.equal(career.step().title, 'Choose Season 4');
  assert.equal(career.step().target.y, 508);

  career.read(withRanks(page(kWon, '20264', 'ANA 12', 'EMRE 0'), 2));
  assert.equal(career.step().title, 'Hold still', 'two pictures have to agree');
  career.read(withRanks(page(kWon, '20264', 'ANA 12', 'EMRE 0'), 2));
  assert.equal(career.step().title, 'Choose Season 13');
  assert.deepEqual(career.step().checks.find(({ list }) => list === 'Ranks'),
    { name: 'Ranks by season', list: 'Ranks', heroes: 3, total: 4, done: false, isActive: true, values: [] });

  show(career, withRanks(page(kWon, '13', 'ANA 40', 'EMRE 0'), 1));
  assert.equal(career.step().title, 'Choose All Modes');

  const { ranks, career: totals } = career.result();
  assert.deepEqual(Object.keys(ranks).sort(), ['13', '20264', '20265', 'current']);
  assert.equal(ranks['20264'].Damage.final.division, 2);
  assert.deepEqual(Object.keys(totals), ['Vendetta'], 'older seasons add no games');
});

test('a season without ranks takes more pictures, since the page may still be loading', () => {
  const career = untilRanks();
  career.read({ ...page(kWon, '20265'), menu: seasonMenu('current', '20265', '20264') });
  const empty = withRanks(page(kWon, '20264'), 0);
  show(career, empty);
  assert.equal(career.step().title, 'Hold still');
  show(career, empty, empty);
  assert.equal(career.step().title, 'Choose All Modes');
  assert.deepEqual(career.result().ranks['20264'], undefined);
});

test('the last ranks that two pictures agreed on count', () => {
  const career = untilRanks();
  show(career, withRanks(page(kWon, '20265', 'VENDETTA 9', 'EMRE 0'), 1));
  assert.equal(career.result().ranks['20265'].Damage.final.division, 1);
});

test('a hero page can be skipped, and the check says so', () => {
  const career = withLists();
  career.readHero(heroPage('Vendetta'));
  assert.equal(career.step().skip, 'Vendetta');
  const before = career.step().checks.find(({ list }) => list === 'Hero pages').heroes;
  career.skip();
  const check = career.step().checks.find(({ list }) => list === 'Hero pages');
  assert.deepEqual([check.name, check.heroes], ['Hero pages, 1 skipped', before + 1]);
  assert.notEqual(career.step().skip, 'Vendetta');
});
