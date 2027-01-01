import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HeroStats, heroStatName, heroTile, statName } from './hero-stats.ts';

const all = [
  ['Time Played', '3540', ''], ['Games Played', '318', ''], ['Games Won', '173', ''], ['Games Lost', '142', ''],
  ['Win Percentage', '55%', ''], ['Eliminations', '6555', '18.55'], ['Eliminations per Life', '2.05', ''],
  ['Assists', '874', '2.47'], ['Deaths', '3200', '9.06'], ['Final Blows', '3792', '10.73'],
  ['Solo Kills', '644', '1.82'], ['Hero Damage Done', '2976581', '8425'], ['', '', ''],
  ['Healing Done', '80909', '229'], ['Objective Time', '360', '01:01'], ['Best Kill Streak', '19', ''], ['', '444', '7.59']
];
const rows = (first, last = first + 11, table = all) => table.slice(first, last)
  .map(([name, total, average], i) => ({ name, total, average, middle: 24 + i * 44 }));
const page = (shown, extra) => ({ isCompetitive: true, season: '20265', hero: 'Vendetta', rows: shown, ...extra });
const todo = [{ season: '20265', hero: 'Vendetta', wins: 173 }, { season: '20265', hero: 'Reaper', wins: 79 }];
const show = (stats, ...pages) => { pages.forEach(p => { stats.read(p, todo); stats.read(p, todo); }); return stats; };

test('reads a hero page over two screens', () => {
  const stats = show(new HeroStats(), page(rows(0)));
  assert.equal(stats.state().kind, 'down');
  assert.equal(stats.isDone(todo[0]), false);
  show(stats, page(rows(6)));
  assert.equal(stats.isDone(todo[0]), true);
  const { minutes, games, won, lost, averages } = stats.result().Vendetta['20265'];
  assert.deepEqual([minutes, games, won, lost], [3540, 318, 173, 142]);
  assert.equal(averages.Eliminations, 18.55);
  assert.equal(averages['Hero Damage Done'], 8425);
  assert.equal(averages['Objective Time'], 61, 'times are in seconds');
  assert.equal(averages['Win Percentage'], undefined);
});

test('a page needs its top first, and says where to scroll when a part was skipped', () => {
  const stats = show(new HeroStats(), page(rows(8)));
  assert.equal(stats.state().kind, 'top');
  show(stats, page(rows(0, 6)), page(rows(5, 8)), page(rows(7, 9)));
  assert.equal(stats.state().kind, 'down');
});

test('ignores a page that still shows the numbers of another season', () => {
  const old = all.map(row => row[0] === 'Games Won' ? ['Games Won', '31', ''] : row);
  const stats = show(new HeroStats(), page(rows(0, 11, old)));
  assert.equal(stats.state().kind, 'wrong');
  assert.deepEqual(stats.result(), {});
  const none = all.filter(([name]) => name !== 'Games Won');
  assert.equal(show(new HeroStats(), page(rows(0, 11, none))).state().kind, 'wrong');
  assert.equal(show(stats, page(rows(0))).state().kind, 'down');
});

test('needs two pictures to agree, and gives up on a number that stays unreadable', () => {
  const stats = new HeroStats();
  stats.read(page(rows(0)), todo);
  assert.equal(stats.state().kind, 'hold');
  const bad = all.map(row => row[0] === 'Deaths' ? ['Deaths', '3200', ''] : row);
  const tired = new HeroStats();
  for (let i = 0; i < 8; i++) tired.read(page(rows(0, 11, bad)), todo);
  assert.equal(tired.state().kind, 'down');
  show(tired, page(rows(6, 17, bad)));
  assert.equal(tired.isDone(todo[0]), true);
  assert.equal(tired.result().Vendetta['20265'].averages.Deaths, undefined);
});

test('leaves out an average that does not fit its total', () => {
  // Every total divided by its average gives the same time played
  const misread = all.map(row => row[0] === 'Deaths' ? ['Deaths', '3200', '3.06'] : row);
  const stats = show(new HeroStats(), page(rows(0, 11, misread)), page(rows(6, 17, misread)));
  const { averages } = stats.result().Vendetta['20265'];
  assert.equal(averages.Deaths, undefined);
  assert.equal(averages.Assists, 2.47);
});

test('knows a stat by its whole name', () => {
  assert.equal(statName('HERO DAMAGE DONE PER LIFE'), 'Hero Damage Done per Life');
  assert.equal(statName('FINAL BLOWS'), 'Final Blows');
  assert.equal(statName('SCOPED CHARGED FINAL BLOWS'), '', "a hero's own stat");
  assert.equal(statName('SUNDERING BLADE KILLS'), '');
  assert.equal(heroStatName('SUNDERING BLADE KILLS'), 'Sundering Blade Kills');
  assert.equal(heroStatName('FINAL BLOVVS'), 'Final Blows');
  assert.equal(heroStatName('| .'), '');
});

test('finds a hero in the picker, which lists each role in two rows', () => {
  const names = (role, count) => Array.from({ length: count }, (_, i) => [`${role}${String.fromCharCode(65 + i)}`, role]);
  const roles = Object.fromEntries([...names('Tank', 15), ...names('Damage', 24), ...names('Support', 16)]);
  const near = (hero, x, y) => {
    const tile = heroTile(hero, roles);
    assert.ok(Math.abs(tile.x + tile.width / 2 - x) < 5 && Math.abs(tile.y + tile.height / 2 - y) < 5, `${hero} ${JSON.stringify(tile)}`);
  };
  // Measured in the game: Hazard, Ramattra, Mei, Vendetta, Ana and Zenyatta
  near('TankE', 361, 850); near('TankI', 180, 912); near('DamageL', 1292, 850);
  near('DamageV', 1171, 912); near('SupportA', 1378, 850); near('SupportP', 1800, 912);
});

test('waits for a row it could not find on screen, and does not skip past it', () => {
  const shown = rows(0).filter((_, i) => i !== 5);
  const stats = show(new HeroStats(), page(shown));
  assert.equal(stats.state().kind, 'hold');
  show(stats, page(shown), page(shown));
  assert.equal(stats.state().kind, 'down');
});

test('says to scroll back after a jump, and ignores numbers left from another page', () => {
  const stats = show(new HeroStats(), page(rows(0, 6)));
  show(stats, page(rows(10)));
  assert.equal(stats.state().kind, 'up');
  // The page before stays on screen while the next one loads
  const other = all.map(([name, total, average]) => [name, total && `9${total}`, average]);
  show(stats, page(rows(4, 15, other)));
  assert.equal(stats.state().kind, 'hold');
  show(stats, page(rows(4)), page(rows(6)));
  assert.equal(stats.result().Vendetta['20265'].averages['Healing Done'], 229);
});

// Lifeweaver and Sombra have no row that marks the end of the useful stats
const short = all.filter(([name]) => name !== 'Best Kill Streak');

test('a page without any of the usual last rows ends at the bottom of its list', () => {
  const stats = show(new HeroStats(), page(rows(0, 11, short)));
  assert.equal(stats.state().kind, 'down');
  show(stats, page(rows(5, 16, short), { isAtBottom: true }));
  assert.equal(stats.isDone(todo[0]), true);
  assert.equal(stats.result().Vendetta['20265'].averages['Objective Time'], 61);
});

test('the bottom does not finish a page with a part still missing', () => {
  const stats = show(new HeroStats(), page(rows(0, 6, short)), page(rows(5, 8, short)));
  show(stats, page(rows(9, 16, short), { isAtBottom: true }));
  assert.equal(stats.isDone(todo[0]), false);
  assert.equal(stats.state().kind, 'up');
});

test('a skipped page is left out, until it is read after all', () => {
  const stats = show(new HeroStats(), page(rows(0)));
  assert.equal(stats.step(page(rows(0)), todo, {}).skip, 'Vendetta');
  stats.skip(page(rows(0)), todo);
  assert.deepEqual([stats.isDone(todo[0]), stats.isSkipped(todo[0])], [true, true]);
  assert.deepEqual(stats.result(), {});
  assert.equal(stats.step(page(rows(0)), todo, {}).title, 'Choose Reaper');
  show(stats, page(rows(6)));
  assert.equal(stats.isSkipped(todo[0]), false);
  assert.equal(stats.result().Vendetta['20265'].games, 318);
  // With nothing of a hero on screen, the next one is skipped
  stats.skip(page([], { isPicking: true }), todo);
  assert.equal(stats.isSkipped(todo[1]), true);
  assert.equal(stats.step(page(rows(0)), todo, {}), undefined);
});
