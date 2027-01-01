import { HeroStats, optionIn, pickerOrder } from './hero-stats';
import type { HeroPage, PageToRead, StatMark } from './hero-stats';
import { sameRanks } from './emblems';
import type { SeasonEmblems } from './emblems';
import type { MatchRecord } from '../match-log/match-log';
import type { Career, SeasonStats } from '../profile/profile';
import { closestName } from '../../lib/screen-text';
import type { Area } from '../../lib/picture';

// Both are sorted highest first, so nothing below the first zero matters
export const kLists = ['Games Won', 'Win Percentage'];
// All-time play time in every mode, read in minutes
export const kHoursList = 'Time Played';
// Stands in for a season, since the hours cover them all
const kAllTime = 'all';

// A line of text and where it is in the list, in pixels at 1920x1080
export interface Line {
  text: string;
  top: number;
  bottom: number;
}

// What the Overview page of the Career Profile shows
export interface CareerPage {
  isCompetitive: boolean;
  isAllModes?: boolean;
  // An open menu hides the numbers
  isCovered?: boolean;
  // 'current' or the digits of an earlier season
  season?: string;
  list?: string;
  // The upper of the two current seasons in the menu, which the game shows with empty or old numbers
  isBroken?: boolean;
  // Whether the list is scrolled to its first hero
  isAtTop?: boolean;
  // Whether it's scrolled to its last hero
  isAtBottom?: boolean;
  lines: Line[];
  // The rank of each role, empty when none could be read
  ranks?: SeasonEmblems;
  // The menu that is open
  menu?: Menu;
}

export interface Menu {
  name: 'mode' | 'season' | 'list';
  // A season's name is written the same way as in `season`
  options: { name: string, area: Area }[];
}

// A hero in the picture that was just read
export interface Row {
  hero: string;
  value: number;
  top: number;
  isRead: boolean;
}

export interface GuideStep {
  title: string;
  text: string;
  // Where to click, and whether that is an option of an open menu
  target?: Area;
  isOption: boolean;
  // The heroes on screen, down to the first zero
  rows: Row[];
  // Whether the list on screen still has something to read or show
  isReading: boolean;
  checks: {
    name: string, list: string, heroes: number, done: boolean, isActive: boolean, values: [hero: string, value: number][],
    // How many there are, when that's known
    total?: number
  }[];
  // Which page is open, or nothing for the Overview page and all others: a hero's Statistics page, the list
  // of matches, or the report of one, where Personal has a layout of its own
  page?: 'hero' | 'history' | 'report' | 'personal';
  // The rows of the table or list on it
  statRows: StatMark[];
  // What the app sees, or nothing while it's another page
  screen: string;
  // What the player can leave out, for a button that says 'Skip Ana' or 'Skip this match'
  skip?: string;
  // There is something to save
  canFinish: boolean;
  // Those that were read from the match history
  matches?: MatchRecord[];
}

export interface ImportResult {
  career: Career;
  // All-time hours by hero, empty when they weren't read
  hours: Record<string, number>;
  // Heroes without a win. The lists don't tell whether they were played and lost.
  zeros: string[];
  // Heroes with a number that couldn't be read
  unsure: string[];
  // Whether an earlier season is part of the totals
  hasLastSeason: boolean;
  // From the hero pages, empty when none were read
  stats: SeasonStats;
  // By season, empty when the player didn't ask for them
  ranks: Record<string, SeasonEmblems>;
}

const kRowHeight = 59;
export const kListHeight = 535;
// Rows closer than this to an edge may be cut off
const kEdge = 8;
const kTextHeight = 14;
const kTries = 5;
// This many heroes with the same numbers in two seasons can't be a coincidence
const kSameHeroes = 3;
// The first hero's place when the list is at its top, with room for a pixel or two of error
const kFirstRowTop = 21 + 6;
// Where a row just above the list would be at the least
const kAboveList = -15;
// The last hero's place when the list is at its bottom, with some room for error
const kLastRowTop = 497 - 6;

const area = (x: number, y: number, width: number, height: number): Area => ({ x, y, width, height });

const kPlayerIcon = area(1770, 2, 86, 86);
const kOverviewTab = area(88, 10, 134, 70);
const kStatisticsTab = area(396, 10, 144, 70);
const kMenus: Record<Menu['name'], Area> = {
  mode: area(580, 330, 300, 37),
  season: area(890, 330, 300, 37),
  list: area(1570, 387, 300, 36)
};

export function seasonOf(text: string): string | undefined {
  if (closestName(text, ['Current competitive season'])) {
    return 'current';
  }

  return /season\s*\d/i.test(text) ? text.replace(/\D/g, '') : undefined;
}

// '20265' is season 5 of 2026, and '13' is from before seasons restarted every year
export const seasonName = (season: string) =>
  season === 'current' ? 'This season' : `Season ${season.length > 4 ? season.slice(4) : season}`;

// A number from one of the lists, written like the game does
export function numberText(list: string, value: number): string {
  if (list === 'Win Percentage') {
    return `${value}%`;
  }
  if (list !== kHoursList || !value) {
    return String(value);
  }

  return value < 60 ? `${value} min` : value < 120 ? '1 hr' : `${Math.floor(value / 60)} hrs`;
}

// The heroes and their numbers, down to the first zero. A row is after a gap when the one above
// it couldn't be read.
export function listRows(lines: Line[], list: string, heroes: string[]) {
  const found: { hero: string, value: number, top: number }[] = [];

  for (const { text, top, bottom } of lines) {
    const match = /^(.+)\s(\d+)(%?)$/.exec(text.trim());
    const hero = match && closestName(match[1], heroes);

    if (
      hero && !!match[3] === (list === 'Win Percentage') &&
      top >= kEdge && bottom <= kListHeight - kEdge &&
      // The hero's own name can end in a number
      text.replace(/\W/g, '').toUpperCase() !== hero.replace(/\W/g, '').toUpperCase()
    ) {
      found.push({ hero, value: Number(match[2]), top });
    }
  }

  // A zero above a hero with a number was misread
  const rows = found.filter(({ value }, i) => value || found.slice(i).every(row => !row.value));
  const firstZero = rows.findIndex(({ value }) => !value);

  return rows.slice(0, firstZero < 0 ? rows.length : firstZero + 1).map((row, i) => ({
    ...row, isAfterGap: row.top - (i ? rows[i - 1].top : kAboveList) > kRowHeight * 1.5
  }));
}

type ReadRow = ReturnType<typeof listRows>[number];

interface ListRead {
  // Numbers that two pictures agreed on
  values: Map<string, number>;
  seen: Map<string, number>;
  // Heroes below a row that couldn't be read, and how often that was tried
  gaps: Map<string, number>;
  // Heroes seen once that then stayed unreadable on screen, and how often
  lost: Map<string, number>;
  // Whether the top was shown. Without it, heroes can be missing above the ones that were read.
  hasTop?: boolean;
  // Whether the last hero was shown, for players without any zero
  hasEnd?: boolean;
  // How far each hero is from the top of the whole list, and how far the last picture was scrolled
  places: Map<string, number>;
  scrolled?: number;
  // The lowest hero in the last picture
  lastHero?: string;
  // Replaces this list if the next picture also shows that it was another one
  other?: ListRead;
}

const emptyList = (): ListRead => ({
  values: new Map(), seen: new Map(), gaps: new Map(), lost: new Map(), places: new Map()
});

const listsOf = (season: string) => season === kAllTime ? [kHoursList] : kLists;

const isListPage = (page: CareerPage | null) =>
  !!page && !!page.season && listsOf(page.season).includes(page.list);

// Collects the player's ranked results while they show the lists in the game, and says what to
// do next. Knows nothing about pictures or windows.
export class CareerImport {
  private _heroes: string[];
  private _roles: Record<string, string>;
  private _stats = new HeroStats();
  private _heroPage: HeroPage | null = null;
  private _lists = new Map<string, ListRead>();
  private _page: CareerPage | null = null;
  private _lastSeason: string | undefined;
  private _skipped = false;
  private _wantsRanks: boolean;
  // Every season the menu listed
  private _seasons = new Set<string>();
  private _ranks = new Map<string, SeasonEmblems>();
  // The ranks in the last pictures, and how many of those in a row agreed
  private _shownRanks: { season: string, ranks: SeasonEmblems, count: number } | null = null;
  // Pictures in a row that showed the broken season. One can be a page that is still loading.
  private _broken = 0;
  private _rows: ReadRow[] = [];

  constructor(heroes: string[], roles: Record<string, string> = {}, wantsRanks = false) {
    this._heroes = heroes;
    this._wantsRanks = wantsRanks;
    this._roles = roles;
  }

  // Call instead of read() while the Statistics tab is showing
  public readHero(shown: HeroPage) {
    // The hero picker hides the mode and season
    const { isCompetitive = true, season = undefined } = this._heroPage || {};
    const page = shown.isPicking ? { ...shown, isCompetitive, season } : shown;

    this.read(null);
    this._heroPage = page;
    this._stats.read(page, this.heroPages());
  }

  // Call with every picture, or null while another page is showing
  public read(shown: CareerPage | null) {
    // Other modes can show a season too, but it isn't used
    const page = this._page = shown && {
      ...shown, season: shown.isAllModes ? kAllTime : shown.isCompetitive ? shown.season : undefined
    };

    const isBroken = !!page && page.season === 'current' && !!page.isBroken;

    this._heroPage = null;

    this._skipped = false;
    this._broken = isBroken ? this._broken + 1 : 0;
    this._rows = [];

    if (page?.isCompetitive && page.season && page.season !== 'current' && !this.isPastLastSeason()) {
      this._lastSeason = page.season;
    }
    if (this._wantsRanks) {
      this.readRanks(isBroken ? null : page);
    }
    if (!isListPage(page) || this.isForRanksOnly(page) || page.isCovered || isBroken) {
      return;
    }

    const list = this.list(page.season, page.list);
    const rows = this._rows = listRows(page.lines, page.list, this._heroes);

    if (!rows.length) {
      return;
    }
    // The scroll bar and the first hero both have to be at the top
    const isAtTop = page.isAtTop && (rows[0].isAfterGap || rows[0].top < kFirstRowTop);

    // While loading, the game can briefly show a list that isn't the player's. The top of the
    // list settles which heroes really are first.
    if (isAtTop && this.isOther(list, rows)) {
      const isRepeated = !!list.other;
      const other = list.other = list.other || emptyList();

      this.record(other, rows, true);

      if (isRepeated) {
        this._lists.set(`${page.season} ${page.list}`, other);
      }

      return;
    }

    list.other = undefined;

    // Only the top of the list can show that a finished one was wrong
    if (this.isListDone(page.season, page.list)) {
      return;
    }
    if (!isAtTop && !list.hasTop) {
      this._skipped = true;
      return;
    }
    if (!isAtTop && !rows[0].value) {
      const firstZero = Array.from(list.seen.keys()).find(hero => !list.seen.get(hero));

      // Everything on screen is zero, which confirms a zero that was read after the other heroes
      if (firstZero && list.values.size) {
        list.values.set(firstZero, 0);
      } else {
        this._skipped = true;
      }

      return;
    }
    if (!isAtTop && list.seen.size && !rows.some(({ hero }) => list.seen.has(hero))) {
      this._skipped = true;
      return;
    }

    this.record(list, rows, isAtTop);
    list.hasEnd = list.hasEnd || (!!page.isAtBottom && rows[rows.length - 1].top > kLastRowTop);
  }

  // Only hero pages can be skipped, since the lists are needed to know which ones there are
  public skip() {
    if (this._heroPage) {
      this._stats.skip(this._heroPage, this.heroPages());
    }
  }

  public step(): GuideStep {
    const page = this._page;
    const hasNoWins = this.isListDone('current', 'Games Won') && !this.played('current', 'Games Won').length;
    const currentDone = hasNoWins || this.isSeasonDone('current');
    const lastDone = !!this._lastSeason && this.isSeasonDone(this._lastSeason);
    const hoursDone = this.isSeasonDone(kAllTime);
    const list = isListPage(page) ? this.list(page.season, page.list) : null;
    const isReading = !!list && !this.isForRanksOnly(page) && (!!list.other || !this.isListDone(page.season, page.list));
    const rows = this._skipped ? [] : this._rows.map(({ hero, value, top }) => ({
      hero, value, top, isRead: value ? list.values.get(hero) === value : this.hasZero(list)
    })).filter(({ isRead }) => isRead || isReading);
    const step = (title: string, text: string, target?: Area, isOption = false): GuideStep => ({
      title, text, target, isOption, rows, isReading,
      canFinish: Object.keys(this.result().career).length > 0,
      checks: [
        ...this.checks('This season', 'current'),
        ...this.checks(this._lastSeason ? seasonName(this._lastSeason) : 'Last season', this._lastSeason),
        ...this.rankCheck(),
        ...this.checks('All time', kAllTime),
        ...this.pageCheck()
      ],
      screen: this.screen(),
      page: this._heroPage ? 'hero' : undefined,
      statRows: this._heroPage ? this._stats.state().rows : []
    });

    // The menu itself, or the option once that menu is open and shows it
    const choose = (title: string, text: string, name: Menu['name'], isWanted: (option: string) => boolean) => {
      const option = optionIn(page.menu, name, isWanted);

      return step(title, text, option || kMenus[name], !!option);
    };
    const seasonsLeft = this.rankSeasons().filter(season => !this._ranks.has(season));
    const ranksDone = !this._wantsRanks || (this._seasons.size > 0 && !seasonsLeft.length);
    const overviewDone = currentDone && lastDone && ranksDone && hoursDone;
    const pages = this.heroPages();
    const hasPagesLeft = pages.some(wanted => !this._stats.isDone(wanted));

    if (this._heroPage && (hasPagesLeft || !overviewDone)) {
      const next = this._stats.step(this._heroPage, pages, this._roles);

      return next
        ? { ...step(next.title, next.text, next.target, next.isOption), isReading: !!this.shownPage(), skip: next.skip }
        : step(
          'Open Overview', currentDone && lastDone
            ? 'Every hero page is read. The rest is on this page, and it is optional.'
            : 'The lists there show which heroes you play.', kOverviewTab
        );
    }
    if (overviewDone && hasPagesLeft) {
      return step(
        'Open Statistics',
        'This last part is optional. It reads your exact games and averages, one hero at a time. You can press Check my ' +
          'numbers whenever you like.', kStatisticsTab
      );
    }
    if (overviewDone) {
      return step('All done', 'Press Check my numbers. Nothing is used until you save.');
    }
    if (!page) {
      return step(
        'Open your Career Profile',
        'Click your player icon, then Career Profile. Stay on the Overview page.', kPlayerIcon
      );
    }
    if (
      this._broken > 1 || (page.season === 'current' &&
        (this.isLastSeason(page.list) || (hasNoWins && page.list === 'Games Won')))
    ) {
      return choose(
        'Choose the lower current season',
        'The menu can list Current Competitive Season twice, and only the lower one is right. ' +
          'If you have no ranked wins yet, choose last season.',
        'season', option => option === 'current'
      );
    }
    // Any order works, so follow what the player opened
    if (isReading) {
      const missed = this._skipped ? list.lastHero : this.missed(list)[0];
      const [gap] = this.openGaps(list);

      if (this._skipped && !missed) {
        return step('Scroll to the top', 'The heroes with the highest numbers come first.');
      }

      const isUnread = this._rows.some(row => row.isAfterGap) &&
        this.isInRange(list, this._rows, page.isAtTop, missed);

      if (missed && !list.other && !isUnread && !rows.some(({ hero }) => hero === missed)) {
        const isBelow = this.whereIs(list, missed) === 'below';

        return step(
          `Scroll ${isBelow ? 'down' : 'back up'} to ${missed}`, 'Some heroes went by too quickly to read.'
        );
      }
      if (gap && !this._rows.some(({ hero, isAfterGap }) => hero === gap && isAfterGap)) {
        const where = this.whereIs(list, gap, kRowHeight);

        if (where !== 'visible') {
          return step(
            where === 'below' ? `Scroll down to ${gap}` : `Scroll back up past ${gap}`,
            'The hero above went by too quickly to read.'
          );
        }
      }
      if (!rows.length || gap || rows.some(row => !row.isRead)) {
        return step(
          'Hold still', 'Reading the heroes on screen. Close chat or menus that cover the list.'
        );
      }

      return step(
        'Scroll down', `These are read. Scroll until ${rows[rows.length - 1].hero} is near the top.`
      );
    }

    const next = page.season && !this.isForRanksOnly(page) && listsOf(page.season).find(name => !this.isListDone(page.season, name));

    if (next) {
      return choose(`Choose ${next}`, `Open this menu and choose ${next}.`, 'list', option => option === next);
    }
    if (currentDone && lastDone && !ranksDone && page.isCompetitive) {
      if (seasonsLeft.includes(page.season) && !page.menu) {
        return step('Hold still', 'Reading your rank in this season.');
      }

      const season = seasonsLeft[0];

      return season
        ? choose(
          `Choose ${seasonName(season)}`, 'Open this menu and choose it. Only your rank is read, so no scrolling.',
          'season', option => option === season
        )
        : choose('Open the season menu', 'It shows which seasons there are, for your rank in each.', 'season', () => false);
    }
    if (currentDone && lastDone && ranksDone) {
      return choose(
        'Choose All Modes',
        'Open this menu and choose All Modes, at the top. This list is optional. It shows which ' +
          'heroes you know from before.', 'mode', option => option === 'All Modes'
      );
    }
    if (!page.isCompetitive) {
      return choose(
        'Choose Competitive', 'Open this menu and choose Competitive.', 'mode', option => option === 'Competitive'
      );
    }
    if (!currentDone) {
      return choose(
        'Choose this season', 'Open this menu and choose Current Competitive Season, the lower one if there are two.',
        'season',
        option => option === 'current'
      );
    }

    return choose(
      'Choose last season',
      'Open this menu and choose the first season below Current Competitive Season. ' +
        "If you didn't play it, choose All Modes in the menu to the left instead.", 'season',
      option => this._lastSeason ? option === this._lastSeason : option !== 'current'
    );
  }

  public result(): ImportResult {
    const career: Career = {};
    const stats = this._stats.result();
    const unsure = new Set<string>();

    [this.isLastSeason('Games Won') ? undefined : 'current', this._lastSeason].filter(season => season).forEach(season => {
      const won = this.list(season, 'Games Won');
      const rates = this.list(season, 'Win Percentage').values;

      won.values.forEach((wins, hero) => {
        const rate = rates.get(hero);

        if (wins && rate) {
          const total = career[hero] || { games: 0, wins: 0 };

          // Without draws, like the win rate
          const exact = wins + (stats[hero]?.[season]?.lost || 0);
          // The game rounds the win rate, so this can be a game off
          const games = Math.abs(wins * 100 / exact - rate) < 1
            ? exact : Math.max(wins, Math.round(wins * 100 / rate));

          career[hero] = { games: total.games + games, wins: total.wins + wins };
        } else if (wins) {
          unsure.add(hero);
        }
      });
      won.lost.forEach((tries, hero) => {
        if (tries > kTries && !won.values.has(hero)) {
          unsure.add(hero);
        }
      });
      // Heroes played briefly have a win rate without a win, so this only matters when a row
      // is known to be missing
      rates.forEach((rate, hero) => {
        if (rate && !won.values.has(hero) && won.gaps.size) {
          unsure.add(hero);
        }
      });
    });

    const isComplete = ['current', this._lastSeason].every(season =>
      !season || kLists.every(name => !this.list(season, name).seen.size) || this.isSeasonDone(season)
    ) && this.isSeasonDone('current');
    const zeros = isComplete ? this._heroes.filter(hero => !career[hero] && !unsure.has(hero)) : [];

    const hours: ImportResult['hours'] = {};

    this.list(kAllTime, kHoursList).values.forEach((value, hero) => {
      if (value) {
        hours[hero] = Math.round(value / 60 * 100) / 100;
      }
    });

    return {
      career, hours, stats, zeros, unsure: Array.from(unsure),
      ranks: Object.fromEntries(Array.from(this._ranks).filter(([, ranks]) => Object.keys(ranks).length)),
      hasLastSeason: !!this._lastSeason && this.isSeasonDone(this._lastSeason)
    };
  }

  // Seasons after the last one are only opened for the rank
  private isPastLastSeason(): boolean {
    return this._wantsRanks && !!this._lastSeason && this.isSeasonDone(this._lastSeason);
  }

  private isForRanksOnly(page: CareerPage): boolean {
    return !!page.isCompetitive && page.season !== 'current' && page.season !== this._lastSeason;
  }

  private rankSeasons(): string[] {
    return Array.from(new Set(['current', ...(this._lastSeason ? [this._lastSeason] : []), ...Array.from(this._seasons)]));
  }

  private readRanks(page: CareerPage | null) {
    if (page?.menu?.name === 'season') {
      page.menu.options.forEach(({ name }) => this._seasons.add(name));
    }
    if (!page?.isCompetitive || !page.season || !page.ranks) {
      this._shownRanks = null;
      return;
    }

    const { season, ranks } = page;
    const isSame = this._shownRanks?.season === season && sameRanks(this._shownRanks.ranks, ranks);
    const count = isSame ? this._shownRanks.count + 1 : 1;

    this._shownRanks = { season, ranks, count };

    // A page that is still loading shows no ranks either
    if (count >= (Object.keys(ranks).length ? 2 : kTries)) {
      this._ranks.set(season, ranks);
    }
  }

  private rankCheck(): GuideStep['checks'] {
    const seasons = this.rankSeasons();
    const count = seasons.filter(season => this._ranks.has(season)).length;

    return this._wantsRanks ? [{
      name: 'Ranks by season', list: 'Ranks', heroes: count, total: seasons.length,
      done: this._seasons.size > 0 && count === seasons.length,
      isActive: !!this._page && !this._page.isAllModes && !!this._page.season && this.isForRanksOnly(this._page), values: []
    }] : [];
  }

  // Every hero known to be played, in the order of the picker, as far as the lists are read. Heroes without a win can
  // still have a win rate, while ones that only lost can't be told apart from ones never played.
  private heroPages(): PageToRead[] {
    const seasons = ['current', this._lastSeason].filter(season => season && this.isListDone(season, 'Games Won'));
    const order = pickerOrder(this._roles);

    return ([] as PageToRead[]).concat(...seasons.map(season => {
      const wins = this.list(season, 'Games Won').values;
      const heroes = [...this.played(season, 'Games Won'), ...this.played(season, 'Win Percentage')].map(([hero]) => hero);

      return Array.from(new Set(heroes)).map(hero => ({ season, hero, wins: wins.get(hero) || 0 }))
        .sort((a, b) => order.indexOf(a.hero) - order.indexOf(b.hero));
    }));
  }

  // The hero page on screen that still has something to read
  private shownPage(): PageToRead | undefined {
    const page = this._heroPage;

    return page && page.isCompetitive && !page.isPicking && !page.menu ? this.heroPages().find(wanted =>
      wanted.season === page.season && wanted.hero === page.hero && !this._stats.isDone(wanted)) : undefined;
  }

  private pageCheck(): GuideStep['checks'] {
    const pages = this.heroPages();
    const count = pages.filter(page => this._stats.isDone(page)).length;
    const skipped = pages.filter(page => this._stats.isSkipped(page)).length;
    const shown = this._heroPage;

    return pages.length ? [{
      name: skipped ? `Hero pages, ${skipped} skipped` : 'Hero pages', list: 'Hero pages', heroes: count, total: pages.length, done: count === pages.length,
      isActive: !!shown && !shown.isPicking && !shown.menu &&
        pages.some(({ season, hero }) => season === shown.season && hero === shown.hero),
      values: []
    }] : [];
  }

  private checks(name: string, season?: string): GuideStep['checks'] {
    return listsOf(season).map(list => {
      const values = season
        ? Array.from(this.list(season, list).values).filter(([, value]) => value)
        : [];

      return {
        name: `${name}: ${list}`,
        list,
        heroes: values.length,
        done: !!season && this.isListDone(season, list),
        isActive: isListPage(this._page) && this._page.season === season && this._page.list === list,
        values: values.sort(([, a], [, b]) => b - a)
      };
    });
  }

  private screen(): string {
    const page = this._page;
    const heroPage = this._heroPage;

    if (heroPage) {
      return ['Statistics', heroPage.season && seasonName(heroPage.season), heroPage.hero].filter(part => part).join(', ');
    }

    if (!page) {
      return '';
    }

    const mode = page.isAllModes ? 'All Modes' : page.isCompetitive ? 'Competitive' : 'another mode';
    const season = page.season && page.season !== kAllTime && seasonName(page.season);

    return [mode, season, page.list].filter(part => part).join(', ');
  }

  private list(season: string, name: string): ListRead {
    const key = `${season} ${name}`;
    const list = this._lists.get(key) || emptyList();

    this._lists.set(key, list);

    return list;
  }

  // Whether the top of the list contradicts what two pictures agreed on
  private isOther({ values }: ListRead, rows: ReadRow[]): boolean {
    const last = rows[rows.length - 1].value;

    return !rows.some(row => row.isAfterGap) && (
      (values.size > 0 && !!rows[0].value && Array.from(values.values()).every(value => !value)) ||
      rows.some(({ hero, value }) => values.has(hero) && values.get(hero) !== value) ||
      Array.from(values).some(([hero, value]) => value > last && !rows.some(row => row.hero === hero))
    );
  }

  // Where a hero is compared to the rows on screen, or the row that is this much higher
  private whereIs(
    { places, scrolled, seen }: ListRead, hero: string, higher = 0
  ): 'above' | 'visible' | 'below' {
    if (this._skipped || scrolled === undefined || !places.has(hero)) {
      const last = this._rows[this._rows.length - 1];

      return last && seen.get(hero) < last.value ? 'below' : 'above';
    }

    const top = places.get(hero) - higher - scrolled;

    return top < kEdge ? 'above' : top + kTextHeight > kListHeight - kEdge ? 'below' : 'visible';
  }

  // Heroes that were on screen before tell how far the list is scrolled, and so where the others are
  private place(list: ListRead, rows: ReadRow[], isAtTop: boolean) {
    const known = rows.filter(({ hero }) => list.places.has(hero))
      .map(({ hero, top }) => list.places.get(hero) - top).sort((a, b) => a - b);

    list.scrolled = isAtTop ? 0 : known[Math.floor(known.length / 2)];

    if (list.scrolled !== undefined) {
      rows.forEach(({ hero, top }) => list.places.set(hero, top + list.scrolled));
    }
  }

  private record(list: ListRead, rows: ReadRow[], isAtTop: boolean) {
    this.place(list, rows, isAtTop);

    const last = rows[rows.length - 1];

    rows.forEach(({ hero, value, isAfterGap }, i) => {
      if (list.seen.get(hero) === value) {
        list.values.set(hero, value);
      }
      if (isAfterGap) {
        list.gaps.set(hero, (list.gaps.get(hero) || 0) + 1);
      } else if (i || isAtTop) {
        list.gaps.delete(hero);
      }

      list.seen.set(hero, value);
    });
    list.lastHero = last.hero;
    list.hasTop = list.hasTop || isAtTop;

    if (rows.some(row => row.isAfterGap)) {
      this.missed(list).filter(hero => this.isInRange(list, rows, isAtTop, hero)).forEach(hero => {
        const tries = (list.lost.get(hero) || 0) + 1;

        list.lost.set(hero, tries);

        if (tries > kTries) {
          list.seen.delete(hero);
        }
      });

      return;
    }

    // A hero read once that isn't in its sorted place was misread, or from another list
    Array.from(list.seen).forEach(([hero, value]) => {
      const belongsHere = value >= last.value && (isAtTop || value < rows[0].value);

      if (!belongsHere || list.values.has(hero) || rows.some(row => row.hero === hero)) {
        return;
      }
      // Heroes with the same number as the last row can be further down
      if (value > last.value) {
        list.seen.delete(hero);
        list.gaps.delete(hero);
      } else if (!value) {
        list.gaps.delete(hero);
      }
    });
  }

  // Whether the hero's number belongs between the ones on screen, but no row shows the hero
  private isInRange({ seen }: ListRead, rows: ReadRow[], isAtTop: boolean, hero: string): boolean {
    const value = seen.get(hero);

    return value >= rows[rows.length - 1].value && (isAtTop || value <= rows[0].value) &&
      !rows.some(row => row.hero === hero);
  }

  // Heroes with a number that only one picture showed
  private missed({ values, seen }: ListRead): string[] {
    return Array.from(seen.keys()).filter(hero => seen.get(hero) && !values.has(hero));
  }

  private openGaps({ gaps }: ListRead): string[] {
    return Array.from(gaps.keys()).filter(hero => gaps.get(hero) <= kTries);
  }

  private played(season: string, name: string) {
    return Array.from(this.list(season, name).values).filter(([, value]) => value);
  }

  // Whether the game kept showing last season's numbers after the player chose the current season
  private isLastSeason(name?: string): boolean {
    if (!this._lastSeason || !kLists.includes(name)) {
      return false;
    }

    const current = this.played('current', name);
    const last = this.list(this._lastSeason, name).values;

    return current.length >= kSameHeroes && current.length === this.played(this._lastSeason, name).length &&
      current.every(([hero, value]) => last.get(hero) === value);
  }

  private hasZero({ values }: ListRead): boolean {
    return Array.from(values.values()).includes(0);
  }

  private isListDone(season: string, name: string): boolean {
    const list = this.list(season, name);

    return !(season === 'current' && this.isLastSeason(name)) && !this.missed(list).length && !this.openGaps(list).length &&
      (this.hasZero(list) || list.hasEnd || list.values.size === this._heroes.length);
  }

  private isSeasonDone(season: string): boolean {
    return listsOf(season).every(name => this.isListDone(season, name));
  }
}
