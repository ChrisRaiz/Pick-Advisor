import type { GuideStep } from './career-import';
import { area } from '../../lib/picture';
import type { Area } from '../../lib/picture';
import { mapOf } from '../match-log/recording';
import type { MatchRecord } from '../match-log/match-log';
import { scoreFits } from '../../lib/screen-text';
import type { Score } from '../../lib/screen-text';

export interface HistoryRow {
  map: string;
  // Left out when it isn't a ranked match
  queue?: string;
  // The least and most milliseconds since it ended, left out when unreadable
  ago?: [least: number, most: number];
  seconds: number;
  result: Result;
  score: Score;
  // Of its text, from the top of the list
  middle: number;
  // Whether it has the glowing border of the match that was clicked last
  isSelected?: boolean;
}

export interface ReportList {
  kind: 'list';
  // Highlights and replays have the same list
  isReports: boolean;
  isAtBottom: boolean;
  rows: HistoryRow[];
}

interface Counts {
  eliminations: number;
  assists: number;
  deaths: number;
}

interface PlayedHero {
  hero: string;
  seconds: number;
  // Percent of the match
  share: number;
}

// Parts that couldn't be read are left out
export interface ReportSummary extends Partial<Counts> {
  kind: 'summary';
  map?: string;
  score?: Score;
  date?: string;
  seconds?: number;
  heroes: PlayedHero[];
}

interface Totals {
  damage: number;
  healing: number;
  mitigation: number;
}

// The Personal page has a button for each hero that was played, and one for all of them
interface PersonalButton {
  name: string;
  // Of its text, from the top of the screen
  middle: number;
}

export interface ReportTotals extends Partial<Counts & Totals> {
  kind: 'totals';
  buttons: PersonalButton[];
}

// The page of one hero, whose stats differ by hero. A number that couldn't be read is empty.
export interface ReportHero {
  kind: 'personal';
  buttons: PersonalButton[];
  hero?: string;
  // The play time
  seconds?: number;
  stats: Record<string, string>;
}

// What the game shows. The Teams page lists other players, so it's recognised by its tab alone.
export type HistoryPage = ReportList | ReportSummary | ReportTotals | ReportHero | { kind: 'profile' | 'teams' };

type Result = 'victory' | 'defeat' | 'draw';

interface Report extends Partial<Counts & Totals> {
  map: string;
  score: Score;
  date: string;
  seconds: number;
  heroes: Map<string, PlayedHero>;
  // From each hero's own page
  stats: Map<string, Record<string, string>>;
  // Whether All Heroes was read
  hasTotals?: boolean;
}

// What several pictures of one page agree on, part by part, so that one unclear part can't hold up the others
class Votes {
  public pictures = 0;
  private _counts = new Map<string, Map<string, number>>();

  public add(parts: Record<string, unknown>) {
    this.pictures++;
    Object.entries(parts).filter(([, value]) => value !== undefined && value !== '').forEach(([name, value]) => {
      const counts = this._counts.get(name) || new Map<string, number>();
      const text = JSON.stringify(value);

      this._counts.set(name, counts.set(text, (counts.get(text) || 0) + 1));
    });
  }

  // The value seen most, once it was seen twice
  public get<T>(name: string): T | undefined {
    const [[text, count] = ['', 0]] = Array.from(this._counts.get(name) || []).sort(([, a], [, b]) => b - a);

    return count > 1 ? JSON.parse(text) : undefined;
  }

  public names = () => Array.from(this._counts.keys());

  // After this many pictures, a part that is still missing isn't going to be read
  public isTired = () => this.pictures > kTries;
}

const kUnits: Record<string, number> = { MINUTE: 60000, HOUR: 3600000, DAY: 86400000, WEEK: 604800000 };
// The list counts about half a minute more than the report, and the app's own recording even more
const kLengthError = 90;
// A report gives the minute the match ended
const kEndError = 5 * 60000;
// The list counts this many seconds more than the report
const kListAhead = 30;
// Percents are rounded, and a hero can be left again within seconds
const kWholeMatch = 95;
// The play time leaves out the time before each round
const kWholeTime = 0.9;
const kTries = 5;

const kPlayerIcon = area(1770, 2, 86, 86);
const kHistoryTab = area(526, 10, 138, 70);
const kSummaryTab = area(80, 10, 150, 70);
const kPersonalTab = area(325, 10, 145, 70);
const kBack = area(14, 14, 46, 62);
const kViewReports = area(936, 957, 268, 53);
const kGameReports = area(50, 425, 320, 50);
export const kReportList = area(430, 370, 1400, 553);
const kRowHeight = 68;
// Around the map's name, since the window that draws the ring is narrower than a row
const kRingWidth = 340;
const kAllHeroes = 'All Heroes';
const kButton = { x: 50, width: 320, height: 50 };

export function readAgo(text: string): HistoryRow['ago'] {
  const [, count, unit] = /(\d+)\s*(MINUTE|HOUR|DAY|WEEK)/i.exec(text) || [];
  const length = unit && kUnits[unit.toUpperCase()];

  return length && [Number(count) * length, (Number(count) + 1) * length];
}

// Seconds from the time at the end of a text
export function readLength(text: string): number | undefined {
  const [, minutes, seconds] = /(\d+):(\d\d)\s*$/.exec(text) || [];

  return minutes && Number(minutes) * 60 + Number(seconds);
}

export function readOutcome(text: string): Pick<HistoryRow, 'result' | 'score'> | undefined {
  const result = (['victory', 'defeat', 'draw'] as const).find(name => text.toLowerCase().includes(name));
  const [, ours, theirs] = /(\d+)\s*-\s*(\d+)\s*$/.exec(text) || [];
  const score: Score = [Number(ours), Number(theirs)];

  return result && theirs && scoreFits(score, result) ? { result, score } : undefined;
}

// When a match ended. Some countries write the day first, so the reading that fits the list is taken.
export function endOf(date: string, now: number, ago: HistoryRow['ago'] = [0, 0]): number | undefined {
  const [, a, b, year, hour, minute, half] = /(\d+)\/(\d+)\/(\d+)\D+(\d+):(\d\d)\s*([AP]M)?/i.exec(date) || [];
  const hours = half ? Number(hour) % 12 + (/p/i.test(half) ? 12 : 0) : Number(hour);
  const ends = [[a, b], [b, a]].filter(([month, day]) => Number(month) <= 12 && Number(day) <= 31)
    .map(([month, day]) => new Date(2000 + Number(year) % 100, Number(month) - 1, Number(day), hours, Number(minute)).getTime());
  const distance = (end: number) => Math.max(now - ago[1] - end, end - (now - ago[0]), 0);

  return ends.sort((x, y) => distance(x) - distance(y))[0];
}

const isSame = (a: { map: string, score: Score, seconds: number }, b: typeof a) =>
  a.map === b.map && String(a.score) === String(b.score) && Math.abs(a.seconds - b.seconds) <= kLengthError;

const sumOf = ({ heroes }: Report, key: 'share' | 'seconds') =>
  Array.from(heroes.values()).reduce((sum, hero) => sum + hero[key], 0);
const isWhole = (report: Report) =>
  sumOf(report, 'share') >= kWholeMatch || sumOf(report, 'seconds') >= report.seconds * kWholeTime;
const kCounts = ['eliminations', 'assists', 'deaths'] as const;
const kTotals = ['damage', 'healing', 'mitigation'] as const;
const listed = (names: string[]) => names.join(', ').replace(/, ([^,]*)$/, ' and $1');

// Collects ranked matches while the player opens their reports, and says what to do next. Knows nothing
// about pictures or windows.
export class HistoryImport {
  private _heroes: string[];
  private _records: MatchRecord[];
  private _rows: HistoryRow[] = [];
  private _reports = new Map<string, Report>();
  // The one that is open, once its Summary is read, and what its pictures agreed on so far
  private _report: Report | null = null;
  private _summary = new Votes();
  private _missing: string[] = [];
  // The page that is open in Personal
  private _personal = new Votes();
  private _shown = '';
  private _page: HistoryPage | null = null;
  private _selected: HistoryRow | undefined;
  private _skipped: HistoryRow[] = [];
  // Whether the open report was skipped
  private _isLeft = false;
  // The match the list last asked for
  private _asked: HistoryRow | undefined;
  private _now = 0;

  constructor(heroes: string[], records: MatchRecord[]) {
    this._heroes = heroes;
    this._records = records;
  }

  // Call with every picture, or null while another page is showing
  public read(page: HistoryPage | null, now: number) {
    const before = this._page;

    this._page = page;
    this._now = now;

    if (page?.kind === 'list') {
      // The next report can be of another match
      this.closeReport();

      if (page.isReports) {
        this._selected = page.rows.find(({ isSelected }) => isSelected) || this._selected;
        page.rows.filter(row => before?.kind === 'list' && before.rows.some(other => isSame(other, row)) && !this.isListed(row))
          .forEach(row => this._rows.push(row));
      }
    } else if (page?.kind === 'summary') {
      this.readSummary(page);
    } else if (page?.kind === 'totals' || page?.kind === 'personal') {
      this.readPersonal(page);
    }
  }

  // Leaves out the match the list asks for, or whatever is still to read in the open report
  public skip() {
    const isInList = this._page?.kind === 'list';
    const row = isInList ? this._asked : this.openRow();

    if (row && !this.isDone(row)) {
      this._skipped.push(row);
    }

    this._isLeft = !isInList;
  }

  public step(): GuideStep {
    const count = this.result().length;
    const { title, text, target, isOption = false, skip } = this.next();
    const kind = this._page?.kind;

    return {
      title, text, target, isOption, skip, rows: [], isReading: title === 'Hold still', canFinish: count > 0, screen: this.screen(),
      page: kind === 'list' ? 'history' : kind === 'totals' || kind === 'personal' ? 'personal' : kind && kind !== 'profile' ? 'report' : undefined,
      checks: [{ name: 'Ranked matches', list: 'Matches', heroes: count, done: title === 'All done', isActive: true, values: [] }],
      statRows: this._page?.kind === 'list' && this._page.isReports ? this._page.rows.map(row => ({
        middle: row.middle, isRead: !!row.queue && this.isDone(row),
        text: !row.queue ? 'Not ranked' : this.reportOf(row) ? 'Read' : this.isKnown(row) ? 'Already here' : this.isSkipped(row) ? 'Skipped' : 'To read'
      })) : [],
      matches: this.result()
    };
  }

  // Every ranked match that was read, as if the app had recorded it. Ones it did record are left out.
  public result(): MatchRecord[] {
    return this._rows.flatMap(row => {
      const report = row.queue && this.reportOf(row);
      const endedAt = report && endOf(report.date, this._now, row.ago);

      return !endedAt || this._records.some(record => !record.isImported && record.endedAt && Math.abs(record.endedAt - endedAt) < kEndError)
        ? [] : [this.record(report, row, endedAt)];
    });
  }

  private next(): Pick<GuideStep, 'title' | 'text' | 'target' | 'skip'> & { isOption?: boolean } {
    const page = this._page;
    const report = this._report;
    const back = { title: 'Go back to the list', text: 'Press Esc, then open the next match.', target: kBack };
    const hold = (missing: string[]) => ({
      title: 'Hold still', skip: report ? 'the rest' : 'this match',
      text: missing.length ? `Reading this page. Still missing: ${listed(missing)}. If it takes long, skip it.` : 'Reading this page.'
    });

    if (this._isLeft && page && page.kind !== 'list' && page.kind !== 'profile') {
      return back;
    }

    switch (page?.kind) {
      case undefined:
        return {
          title: 'Open your match history', text: 'Click your player icon, then Career Profile, then History.', target: kPlayerIcon
        };
      case 'profile': return { title: 'Open History', text: 'Your matches are in this tab.', target: kHistoryTab };
      case 'list': return this.nextInList(page);
      case 'teams':
        return { title: 'Open Summary', text: 'This page is never read, since it shows other players.', target: kSummaryTab };
      case 'summary':
        if (!report) {
          return hold(this._missing);
        }
        if (!isWhole(report)) {
          return {
            title: 'Show the other heroes', text: 'You played more heroes in this match. Scroll down in Heroes Played.', skip: 'this match'
          };
        }

        return this.toOpen(report).length ? {
          title: 'Open Personal', text: 'This match is read. Personal adds your stats on each hero, and your damage and healing.',
          target: kPersonalTab, skip: 'the rest'
        } : back;
      case 'totals':
      case 'personal': {
        if (!report || this.isOther(page)) {
          return { title: 'Open Summary', text: 'It shows which match this is.', target: kSummaryTab, skip: 'this match' };
        }

        const names = this.toOpen(report);
        const shown = page.kind === 'totals' ? kAllHeroes : page.hero;

        // Nothing is shown for a moment when the page opens
        if (!names.length) {
          return back;
        }
        if (!shown || names.includes(shown)) {
          return hold([]);
        }

        const button = page.buttons.find(({ name }) => name === names[0]);

        return {
          title: `Choose ${names[0]}`, isOption: true, skip: 'the rest',
          text: names[0] === kAllHeroes ? 'It shows your damage and healing for the whole match.' : 'It shows your stats on this hero.',
          target: button && area(kButton.x, Math.round(button.middle) - kButton.height / 2, kButton.width, kButton.height)
        };
      }
    }
  }

  // The pages of Personal that are still to read
  private toOpen = ({ heroes, stats, hasTotals }: Report) =>
    [...Array.from(heroes.keys()).filter(hero => hero && !stats.has(hero)), ...(hasTotals ? [] : [kAllHeroes])];

  private nextInList({ isReports, isAtBottom, rows }: ReportList) {
    if (!isReports) {
      return { title: 'Choose Game Reports', text: 'This list has your matches since the last patch.', target: kGameReports };
    }
    const shown = rows.filter(row => this.isListed(row));

    if (!shown.length) {
      return { title: 'Hold still', text: 'Reading your matches. If this list is empty, there is nothing to import yet.' };
    }

    const isLeft = (row: HistoryRow) => row.queue && !this.isDone(row);
    const selected = this._selected && shown.find(row => isSame(row, this._selected));

    if (selected && isLeft(selected)) {
      this._asked = selected;

      return {
        title: 'Click View Game Reports', text: `${selected.map} is selected: its border glows. This button opens its report.`,
        // A label would say the same again
        target: kViewReports, isOption: true, skip: selected.map
      };
    }

    const next = this._asked = shown.find(isLeft);

    if (next) {
      return {
        title: `Click ${next.map}`, skip: next.map,
        text: 'First click the match, so that its border glows. Then click View Game Reports below the list. Any order works.',
        target: area(kReportList.x, kReportList.y + next.middle - kRowHeight / 2, kRingWidth, kRowHeight),
        // A label would cover the match above
        isOption: true
      };
    }

    if (shown.length < rows.length) {
      return { title: 'Hold still', text: 'Reading your matches.' };
    }

    return isAtBottom ? { title: 'All done', text: 'Press Check my numbers. Nothing is used until you save.' }
      : { title: 'Scroll down', text: 'Every ranked match on screen is done. At the end of the list, press Check my numbers.' };
  }

  private closeReport() {
    this._report = null;
    this._summary = new Votes();
    this._missing = [];
    this._personal = new Votes();
    this._shown = '';
    this._isLeft = false;
  }

  private readSummary({ kind, heroes, date, ...facts }: ReportSummary) {
    const parts = {
      ...facts, date: date && endOf(date, this._now) ? date.replace(/\s/g, '') : undefined,
      ...Object.fromEntries(heroes.map(played => [`hero ${played.hero}`, played]))
    };
    const clashes = (['map', 'score', 'seconds', 'date'] as const).filter(name =>
      parts[name] !== undefined && this._summary.get(name) !== undefined &&
      JSON.stringify(this._summary.get(name)) !== JSON.stringify(parts[name]));

    // One part can be misread, but two are another match
    if (clashes.length > 1) {
      this.closeReport();
    }

    const votes = this._summary;

    votes.add(parts);

    const isTired = votes.isTired();
    const row = isTired ? this.openRow() : undefined;
    const [map, end] = [votes.get<string>('map'), votes.get<string>('date')];
    const score = votes.get<Score>('score') || row?.score;
    const seconds = votes.get<number>('seconds') || (row && row.seconds - kListAhead);
    const played = votes.names().filter(name => name.startsWith('hero ')).map(name => votes.get<PlayedHero>(name)).filter(hero => hero);
    const counts = Object.fromEntries(kCounts.map(name => [name, votes.get<number>(name)]));
    const missing = Object.entries({
      'the map': !map, 'the score': !score, 'the length': !seconds, 'the date': !end, 'your heroes': !played.some(({ hero }) => hero)
    }).filter(([, isMissing]) => isMissing).map(([name]) => name);

    this._missing = [
      ...missing, ...(isTired ? [] : [...kCounts.filter(name => counts[name] === undefined), ...(heroes.some(({ hero }) => !hero) ? ['a hero'] : [])])
    ];

    if (this._missing.length) {
      return;
    }

    const key = `${map} ${end}`;
    const report = this._report = this._reports.get(key) || { map, score, date: end, seconds, heroes: new Map(), stats: new Map() };

    this._reports.set(key, report);
    Object.assign(report, counts);
    played.forEach(hero => report.heroes.set(hero.hero, hero));
  }

  private readPersonal(page: ReportTotals | ReportHero) {
    const shown = page.kind === 'totals' ? kAllHeroes : page.hero || '';

    if (shown !== this._shown) {
      this._personal = new Votes();
      this._shown = shown;
    }
    if (!this._report || !shown || this.isOther(page)) {
      return;
    }

    const votes = this._personal;
    const isTired = votes.pictures >= kTries;

    if (page.kind === 'totals') {
      const totals = () => Object.fromEntries(kTotals.map(name => [name, votes.get<number>(name)]));

      votes.add(Object.fromEntries(kTotals.map(name => [name, page[name]])));

      if (isTired || !Object.values(totals()).includes(undefined)) {
        Object.assign(this._report, totals(), { hasTotals: true });
      }

      return;
    }

    votes.add(page.stats);

    const names = Object.keys(page.stats);

    if (isTired || (names.length && names.every(name => votes.get(name) !== undefined))) {
      this._report.stats.set(shown, Object.fromEntries(
        votes.names().filter(name => votes.get(name) !== undefined).map(name => [name, votes.get<string>(name)])
      ));
    }
  }

  // Personal doesn't say which match it's from, but a different one would have other numbers
  private isOther(page: ReportTotals | ReportHero): boolean {
    const differs = (a: number | undefined, b: number | undefined) => a !== undefined && b !== undefined && a !== b;

    return page.kind === 'totals' ? kCounts.some(name => differs(page[name], this._report[name]))
      : !!page.hero && (!this._report.heroes.has(page.hero) || differs(page.seconds, this._report.heroes.get(page.hero).seconds));
  }

  // The row of the open report, as far as its parts are read
  private openRow(): HistoryRow | undefined {
    const [map, score, seconds] = ['map', 'score', 'seconds'].map(name => this._summary.get<any>(name));
    const like = this._rows.filter(row => row.queue && map && isSame(row, { map, score: score || row.score, seconds: seconds || row.seconds }));

    return like.length === 1 ? like[0] : like.find(row => this._selected && isSame(row, this._selected)) ||
      (map ? undefined : this._selected || this._asked);
  }

  private isListed = (row: HistoryRow) => this._rows.some(known => isSame(known, row));

  private isSkipped = (row: HistoryRow) => this._skipped.some(skipped => isSame(skipped, row));

  private reportOf(row: HistoryRow): Report | undefined {
    return Array.from(this._reports.values()).find(report => isSame(report, row) && isWhole(report));
  }

  // Whether the app recorded or imported this match before
  private isKnown({ map, seconds, result, ago }: HistoryRow): boolean {
    return this._records.some(record => {
      const { startedAt, endedAt, entries } = record;
      const since = this._now - endedAt;
      const unit = ago && ago[1] - ago[0];

      return endedAt !== null && mapOf(record) === map && Math.abs((endedAt - startedAt) / 1000 - seconds) <= kLengthError &&
        entries.filter(({ name, value }) => name === 'match_outcome' && value).pop()?.value === result &&
        (!ago || (since > ago[0] - unit && since < ago[1] + unit));
    });
  }

  private isDone = (row: HistoryRow) => !!this.reportOf(row) || this.isKnown(row) || this.isSkipped(row);

  private record(report: Report, { queue, result }: HistoryRow, endedAt: number): MatchRecord {
    const { map, score, seconds, eliminations, assists, deaths, damage, healing, mitigation } = report;
    const heroes = Array.from(report.heroes.values()).filter(({ hero }) => this._heroes.includes(hero))
      .sort((a, b) => b.seconds - a.seconds);
    // The time in which nobody could fight comes first, so that each hero keeps the play time the game counted
    let from = Math.max(0, seconds - heroes.reduce((sum, hero) => sum + hero.seconds, 0));
    const entries = [
      ...Object.entries({ game_type: 'RANKED', game_queue_type: queue, map }).map(([name, value]) => ({ t: 0, name, value })),
      ...heroes.map(hero => {
        const t = from * 1000;

        from += hero.seconds;

        return {
          t, name: 'roster_0', value: {
            is_local: true, is_teammate: true, hero_name: hero.hero, kills: eliminations, assists, deaths, damage,
            healed: healing, mitigated: mitigation, hero_stats: report.stats.get(hero.hero)
          }
        };
      }),
      ...Object.entries({ match_outcome: result, final_score: score }).map(([name, value]) => ({ t: seconds * 1000, name, value }))
    ];

    return { startedAt: endedAt - seconds * 1000, endedAt, isImported: true, entries };
  }

  private screen(): string {
    const page = this._page;

    return !page ? '' : page.kind === 'profile' ? 'your Career Profile' : page.kind === 'list' ? 'your match history'
      : page.kind === 'summary' && page.map ? `the report of ${page.map}` : 'a match report';
  }
}
