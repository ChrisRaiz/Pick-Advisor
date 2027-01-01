import type { HeroStat, SeasonStats } from '../profile/profile';
import type { Menu } from './career-import';
import { closestName } from '../../lib/screen-text';
import type { Area } from '../../lib/picture';

// One row of a hero's Statistics page. The name is empty for stats that aren't used, such as a
// hero's own abilities. Time played is in minutes.
export interface StatRow {
  name: string;
  total: string;
  average: string;
  // Of its text, from the top of the table
  middle: number;
}

export interface HeroPage {
  isCompetitive: boolean;
  season?: string;
  // Nothing for All Heroes
  hero?: string;
  // Whether the hero picker is open
  isPicking?: boolean;
  // Whether the table is scrolled to its end, or has no more rows than fit
  isAtBottom?: boolean;
  menu?: Menu;
  rows: StatRow[];
}

// A page to read, with the wins the Overview page showed
export interface PageToRead {
  season: string;
  hero: string;
  wins: number;
}

const kTotals = ['Time Played', 'Games Played', 'Games Won', 'Games Lost'];
const kAccuracies = ['Weapon Accuracy', 'Critical Hit Accuracy'];
// Damage Mitigated has this name in match reports. No tank page has been seen yet.
const kAveraged = [
  'Eliminations', 'Assists', 'Deaths', 'Final Blows', 'Solo Kills', 'Hero Damage Done', 'Healing Done',
  'Damage Mitigated', 'Objective Contest Time', 'Objective Time', 'Objective Kills'
];
// The last useful stat comes before these. Some heroes have none of them.
const kEnds = ['Best Kill Streak', 'Multikills', 'On Fire'];
// Not used, but one of the others could be mistaken for them
const kOthers = [
  'Win Percentage', 'Eliminations per Life', 'Hero Damage Done per Life', 'Critical Hits', 'Critical Hits per Life',
  'Critical Hit Kills', 'Self Healing', 'Melee Final Blows', 'Long Range Final Blows', 'Environmental Kills',
  'Players Protected'
];
const kNames = [...kTotals, ...kAccuracies, ...kAveraged, ...kEnds, ...kOthers];

export const kStatPitch = 44;
const kTries = 5;

const area = (x: number, y: number, width: number, height: number): Area => ({ x, y, width, height });

const kMenus: Record<'mode' | 'season', Area> = { mode: area(326, 324, 300, 36), season: area(636, 324, 300, 36) };
const kChangeHero = area(50, 682, 256, 53);

// The option to choose, once its menu is open. The game lists the current season twice, and the
// upper one shows wrong numbers.
export function optionIn(menu: Menu | undefined, name: Menu['name'], isWanted: (option: string) => boolean) {
  const options = menu?.name === name ? menu.options.filter(option => isWanted(option.name)) : [];

  return options[options[0]?.name === 'current' ? options.length - 1 : 0]?.area;
}

const letters = (text: string) => text.replace(/[^a-z]/gi, '').length;

export function statName(text: string): string {
  const name = closestName(text, kNames);

  // A hero's own stat can end in a known name
  return name && Math.abs(letters(text) - letters(name)) <= 3 ? name : '';
}

// Like statName, but keeps the names of a hero's own stats
export const heroStatName = (text: string): string => statName(text) ||
  (letters(text) > 3 ? text.toLowerCase().replace(/[^a-z0-9%' -]/g, '').trim().replace(/\b[a-z]/g, letter => letter.toUpperCase()) : '');

// The heroes of each role, as the picker lists them
const pickerRoles = (roles: Record<string, string>) => ['Tank', 'Damage', 'Support'].map(role =>
  Object.keys(roles).filter(name => roles[name] === role).sort((a, b) => a.localeCompare(b, 'en')));

// From the top left of the first role to the bottom right of the last one
export const pickerOrder = (roles: Record<string, string>): string[] => ([] as string[]).concat(...pickerRoles(roles));

// The picker lists each role alphabetically in two rows, with the roles side by side in the middle.
// shortcut: seen with 15, 24 and 16 heroes only, check it when a hero is added.
export function heroTile(hero: string, roles: Record<string, string>): Area {
  const [pitch, gap, size] = [60.3, 26, 58];
  const groups = pickerRoles(roles);
  const columns = groups.map(({ length }) => Math.ceil(length / 2));
  let x = 960 - (columns.reduce((sum, count) => sum + count, 0) * pitch + 2 * gap) / 2;

  for (let i = 0; i < groups.length; i++) {
    const at = groups[i].indexOf(hero);

    if (at >= 0) {
      const isBelow = at >= columns[i];
      // The lower row ends on the right
      const column = isBelow ? at - columns[i] + 2 * columns[i] - groups[i].length : at;

      return { x: Math.round(x + column * pitch), y: isBelow ? 883 : 821, width: size, height: size };
    }

    x += columns[i] * pitch + gap;
  }

  return undefined;
}

interface PageRead {
  // By place in the table, starting at 0
  rows: Map<number, StatRow>;
  seen: Map<number, string>;
  tries: Map<number, number>;
  // The place of the last row, once the bottom was shown
  last?: number;
}

// What the open page needs: nothing more, its top, holding still, scrolling, or other numbers
export type PageState = {
  kind: 'done' | 'top' | 'hold' | 'up' | 'down' | 'wrong' | 'none';
  rows: StatMark[];
};

export interface StatMark {
  text: string;
  middle: number;
  isRead: boolean;
}

// What to do next, and what to click
export interface PageStep {
  title: string;
  text: string;
  target?: Area;
  isOption?: boolean;
  // The hero whose page can be skipped
  skip?: string;
}

const keyOf = ({ season, hero }: Pick<HeroPage, 'season' | 'hero'>) => `${season} ${hero}`;
const needsAverage = (name: string) => kAveraged.includes(name);
const isUseful = (name: string) => kTotals.includes(name) || kAccuracies.includes(name) || needsAverage(name);
const isReadable = ({ name, total, average }: StatRow) =>
  !isUseful(name) || (needsAverage(name) ? !!average : !!total);
const seconds = (text: string) => text.split(':').reduce((sum, part) => sum * 60 + Number(part), 0);

// Collects hero pages from the Statistics tab
export class HeroStats {
  private _pages = new Map<string, PageRead>();
  private _skipped = new Set<string>();
  private _state: PageState = { kind: 'none', rows: [] };

  // Call with every picture of the Statistics tab
  public read(page: HeroPage, todo: PageToRead[]) {
    const wanted = this.find(page, todo);

    // An open menu doesn't change what the page needs
    this._state = { kind: page.menu ? this._state.kind : 'none', rows: [] };

    if (!wanted || !page.isCompetitive || page.isPicking || page.menu || !page.rows.length) {
      return;
    }

    const known = this.page(wanted);
    const first = page.rows.find(({ name }) => name === 'Time Played');
    const offset = first ? -first.middle : this.offset(known, page.rows);

    if (offset === undefined) {
      this._state = { kind: known.rows.size ? 'up' : 'top', rows: [] };
      return;
    }
    if (this.isOther(known, page.rows)) {
      this._state = { kind: 'hold', rows: [] };
      return;
    }
    // After a switch, the game shows the numbers of the page before for a moment
    if (first && !this.hasWins(page.rows, wanted.wins)) {
      this._state = { kind: 'wrong', rows: [] };
      return;
    }

    const places = page.rows.map(({ middle }) => Math.round((middle + offset) / kStatPitch));
    const [top, bottom] = [Math.min(...places), Math.max(...places)];
    let isMissing = false;

    if (page.isAtBottom) {
      known.last = Math.max(known.last ?? 0, bottom);
    }

    for (let place = top; place <= bottom; place++) {
      // Nothing when the row's name wasn't found on screen
      const row = page.rows[places.indexOf(place)];
      const text = row && JSON.stringify([row.name, row.total, row.average]);
      const tries = (known.tries.get(place) || 0) + 1;

      if (!known.rows.has(place)) {
        known.tries.set(place, tries);

        if ((row && isReadable(row) && known.seen.get(place) === text) || tries > kTries) {
          known.rows.set(place, row || { name: '', total: '', average: '', middle: 0 });
        }

        known.seen.set(place, text);
        isMissing = isMissing || (!known.rows.has(place) && place <= this.end(known));
      }
    }

    const isRead = (place: number) => known.rows.has(place);

    this._state = {
      kind: isMissing ? 'hold' : this.isDone(wanted) ? 'done' : this.firstMissing(known) < top ? 'up' : 'down',
      rows: page.rows.map(({ name, total, average, middle }, i) => ({
        text: isUseful(name) && name !== 'Time Played' ? average || total : '', middle, isRead: isRead(places[i])
      }))
    };
  }

  // What to do on this page, or nothing once every page is read
  public step(page: HeroPage, todo: PageToRead[], roles: Record<string, string>): PageStep | undefined {
    const step = this.next(page, todo, roles);

    return step && { ...step, skip: this.toSkip(page, todo).hero };
  }

  // Leaves out the page on screen, or the next one if that isn't needed. Reading it all later still counts.
  public skip(page: HeroPage, todo: PageToRead[]) {
    const skipped = this.toSkip(page, todo);

    if (skipped) {
      this._skipped.add(keyOf(skipped));
    }
  }

  private toSkip(page: HeroPage, todo: PageToRead[]): PageToRead | undefined {
    const left = todo.filter(wanted => !this.isDone(wanted));

    return (!page.isPicking && this.find(page, left)) || left.find(({ season }) => season === page.season) || left[0];
  }

  private next(page: HeroPage, todo: PageToRead[], roles: Record<string, string>): PageStep | undefined {
    const left = todo.filter(wanted => !this.isDone(wanted));
    const [next] = [...left.filter(({ season }) => season === page.season), ...left];
    const choose = (title: string, text: string, name: 'mode' | 'season', isWanted: (option: string) => boolean) => {
      const option = optionIn(page.menu, name, isWanted);

      return { title, text, target: option || kMenus[name], isOption: !!option };
    };

    if (!next) {
      return undefined;
    }
    if (page.isPicking) {
      return { title: `Choose ${next.hero}`, text: '', target: heroTile(next.hero, roles), isOption: true };
    }
    if (!page.isCompetitive) {
      return choose('Choose Competitive', 'Open this menu and choose Competitive.', 'mode', option => option === 'Competitive');
    }
    if (this.find(page, left)) {
      switch (this._state.kind) {
        case 'top': return { title: 'Scroll to the top', text: 'The page starts with Time Played.' };
        case 'up': return { title: 'Scroll back up', text: 'Some rows went by too quickly to read.' };
        case 'down': return { title: 'Scroll down', text: 'These are read. Stop at Best Kill Streak or Multikills, or at the end.' };
        case 'wrong': return choose(
          page.season === 'current' ? 'Choose the lower current season' : 'Choose this season again',
          "These wins don't match your Overview page. If that doesn't help, skip this hero.",
          'season', option => option === page.season
        );
        default: return { title: 'Hold still', text: 'Reading this page. Close chat or menus that cover it.' };
      }
    }
    if (next.season !== page.season) {
      return next.season === 'current'
        ? choose(
          'Choose this season', 'Open this menu and choose the lower Current Competitive Season.', 'season',
          option => option === 'current'
        )
        : choose(
          'Choose last season', 'Open this menu and choose the season you showed before.', 'season',
          option => option === next.season
        );
    }

    return {
      // A label would cover the hero's name
      title: `Choose ${next.hero}`, text: `Press Change Hero, then choose ${next.hero}.`, target: kChangeHero, isOption: true
    };
  }

  public state(): PageState {
    return this._state;
  }

  // Whether nothing more is needed from the player
  public isDone = (page: Pick<PageToRead, 'season' | 'hero'>) => this.isRead(page) || this._skipped.has(keyOf(page));

  public isSkipped = (page: Pick<PageToRead, 'season' | 'hero'>) => this._skipped.has(keyOf(page)) && !this.isRead(page);

  private isRead(wanted: Pick<PageToRead, 'season' | 'hero'>): boolean {
    const page = this._pages.get(keyOf(wanted));

    if (!page || !page.rows.size) {
      return false;
    }

    const end = this.end(page);

    return end < Infinity && this.firstMissing(page) > end;
  }

  // Every finished page, by hero and season
  public result(): SeasonStats {
    const stats: SeasonStats = {};

    this._pages.forEach((page, key) => {
      const at = key.indexOf(' ');
      const [season, hero] = [key.slice(0, at), key.slice(at + 1)];

      if (this.isRead({ season, hero })) {
        stats[hero] = { ...stats[hero], [season]: this.stat(page) };
      }
    });

    return stats;
  }

  private stat({ rows }: PageRead): HeroStat {
    const all = Array.from(rows.values());
    const total = (name: string) => Number(all.find(row => row.name === name)?.total || 0);
    const averages: HeroStat['averages'] = {};
    // Every total divided by its average gives the time played, so one that differs was misread
    const counted = all.filter(({ name, total, average }) =>
      needsAverage(name) && /^\d+$/.test(total) && Number(average) > 0);
    const times = counted.map(row => Number(row.total) / Number(row.average)).sort((a, b) => a - b);
    const time = times[Math.floor(times.length / 2)];

    all.forEach(row => {
      const { name, average } = row;

      if (kAccuracies.includes(name) && /^\d+%$/.test(row.total)) {
        averages[name] = parseInt(row.total, 10);
      } else if (needsAverage(name) && average) {
        const value = average.includes(':') ? seconds(average) : Number(average);
        const isOff = counted.includes(row) &&
          Math.abs(Number(row.total) / time - value) > value * 0.02 + (average.includes('.') ? 0.01 : 1);

        if (!isOff) {
          averages[name] = value;
        }
      }
    });

    return {
      minutes: total('Time Played'), games: total('Games Played'), won: total('Games Won'), lost: total('Games Lost'),
      averages
    };
  }

  private find({ season, hero }: HeroPage, todo: PageToRead[]) {
    return todo.find(page => page.season === season && page.hero === hero);
  }

  private page(wanted: PageToRead): PageRead {
    const key = keyOf(wanted);
    const page = this._pages.get(key) || { rows: new Map(), seen: new Map(), tries: new Map() };

    this._pages.set(key, page);

    return page;
  }

  // Whether most rows that were read before now show other numbers
  private isOther({ rows }: PageRead, shown: StatRow[]): boolean {
    let [same, other] = [0, 0];

    rows.forEach(({ name, total }) => {
      const row = name && total && shown.find(row => row.name === name && row.total);

      if (row) {
        row.total === total ? same++ : other++;
      }
    });

    return other > same;
  }

  // Rows that were on screen before tell how far the table is scrolled
  private offset({ rows }: PageRead, shown: StatRow[]): number | undefined {
    const offsets: number[] = [];

    rows.forEach(({ name }, place) => {
      const row = name && shown.find(other => other.name === name);

      if (row) {
        offsets.push(place * kStatPitch - row.middle);
      }
    });

    return offsets.sort((a, b) => a - b)[Math.floor(offsets.length / 2)];
  }

  // The row is left out for a hero without wins
  private hasWins(rows: StatRow[], wins: number): boolean {
    const won = rows.find(({ name }) => name === 'Games Won');

    return won ? !won.total || Number(won.total) === wins : !wins;
  }

  private firstMissing({ rows }: PageRead): number {
    let place = 0;

    while (rows.has(place)) {
      place++;
    }

    return place;
  }

  private end({ rows, last = Infinity }: PageRead): number {
    const ends = Array.from(rows).filter(([, { name }]) => kEnds.includes(name)).map(([place]) => place);

    return Math.min(last, ...ends);
  }
}
