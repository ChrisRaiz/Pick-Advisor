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

export interface ReportTotals extends Partial<Counts & Totals> {
  kind: 'totals';
}

// What the game shows. The Teams page lists other players, so it's recognised by its tab alone.
export type HistoryPage = ReportList | ReportSummary | ReportTotals | { kind: 'profile' | 'teams' | 'personal' };

type Result = 'victory' | 'defeat' | 'draw';

interface Report extends Counts, Partial<Totals> {
  map: string;
  score: Score;
  date: string;
  seconds: number;
  heroes: Map<string, PlayedHero>;
}

const kUnits: Record<string, number> = { MINUTE: 60000, HOUR: 3600000, DAY: 86400000, WEEK: 604800000 };
// The list counts about half a minute more than the report, and the app's own recording even more
const kLengthError = 90;
// A report gives the minute the match ended
const kEndError = 5 * 60000;
// Percents are rounded, and a hero can be left again within seconds
const kWholeMatch = 95;

const kPlayerIcon = area(1770, 2, 86, 86);
const kHistoryTab = area(526, 10, 138, 70);
const kSummaryTab = area(80, 10, 150, 70);
const kPersonalTab = area(325, 10, 145, 70);
const kBack = area(14, 14, 46, 62);
const kGameReports = area(50, 425, 320, 50);
export const kReportList = area(430, 370, 1400, 553);
const kRowHeight = 68;
// Around the map's name, since the window that draws the ring is narrower than a row
const kRingWidth = 340;
// All Heroes comes below the heroes that were played.
// shortcut: seen with one hero only, check it with more.
const kAllHeroes = { top: 215, pitch: 75 };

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

const isWhole = ({ heroes }: Report) =>
  Array.from(heroes.values()).reduce((sum, { share }) => sum + share, 0) >= kWholeMatch;

// Collects ranked matches while the player opens their reports, and says what to do next. Knows nothing
// about pictures or windows.
export class HistoryImport {
  private _heroes: string[];
  private _records: MatchRecord[];
  private _rows: HistoryRow[] = [];
  private _reports = new Map<string, Report>();
  // The last one that was open
  private _report: Report | null = null;
  private _page: HistoryPage | null = null;
  // Whether the page read the same as the picture before
  private _isSteady = false;
  private _now = 0;

  constructor(heroes: string[], records: MatchRecord[]) {
    this._heroes = heroes;
    this._records = records;
  }

  // Call with every picture, or null while another page is showing
  public read(page: HistoryPage | null, now: number) {
    this._isSteady = JSON.stringify(page) === JSON.stringify(this._page);
    this._page = page;
    this._now = now;

    if (!this._isSteady) {
      return;
    }
    if (page?.kind === 'list' && page.isReports) {
      page.rows.filter(row => !this._rows.some(known => isSame(known, row))).forEach(row => this._rows.push(row));
    } else if (page?.kind === 'summary') {
      this.readSummary(page);
    } else if (page?.kind === 'totals' && this.fits(page)) {
      const { damage, healing, mitigation } = page;

      Object.assign(this._report, { damage, healing, mitigation });
    }
  }

  public step(): GuideStep {
    const count = this.result().length;
    const { title, text, target, isOption = false } = this.next();
    const kind = this._page?.kind;

    return {
      title, text, target, isOption, rows: [], isReading: title === 'Hold still', canFinish: count > 0, screen: this.screen(),
      page: kind === 'list' ? 'history' : kind && kind !== 'profile' ? 'report' : undefined,
      checks: [{ name: 'Ranked matches', list: 'Matches', heroes: count, done: title === 'All done', isActive: true, values: [] }],
      statRows: this._page?.kind === 'list' && this._page.isReports ? this._page.rows.map(row => ({
        middle: row.middle, isRead: !!row.queue && this.isDone(row),
        text: !row.queue ? 'Not ranked' : this.reportOf(row) ? 'Read' : this.isKnown(row) ? 'Already here' : 'To read'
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

  private next(): { title: string, text: string, target?: Area, isOption?: boolean } {
    const page = this._page;
    const report = this._report;
    const back = { title: 'Go back to the list', text: 'This match is read. Press Esc, then open the next one.', target: kBack };
    const hold = { title: 'Hold still', text: 'Reading this page. If it takes long, go back and open the match again.' };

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
        if (!this._isSteady || !report || !this.isReport(page, report)) {
          return hold;
        }
        if (!isWhole(report)) {
          return { title: 'Show the other heroes', text: 'You played more heroes in this match. Scroll down in Heroes Played.' };
        }

        return report.damage !== undefined ? back : {
          title: 'Open Personal', text: 'This match is read. Personal adds your damage and healing. To skip that, press Esc and open the next one.',
          target: kPersonalTab
        };
      case 'personal': return !report ? { title: 'Open Summary', text: 'It shows which match this is.', target: kSummaryTab }
        : report.damage !== undefined ? back : {
          title: 'Choose All Heroes', text: 'It shows your damage and healing for the whole match.', isOption: true,
          target: area(50, kAllHeroes.top + kAllHeroes.pitch * report.heroes.size, 320, 50)
        };
      case 'totals':
        if (!this._isSteady || page.damage === undefined) {
          return hold;
        }

        return this.fits(page) ? back
          : { title: 'Open Summary', text: 'It shows which match this is.', target: kSummaryTab };
    }
  }

  private nextInList({ isReports, isAtBottom, rows }: ReportList) {
    if (!isReports) {
      return { title: 'Choose Game Reports', text: 'This list has your matches since the last patch.', target: kGameReports };
    }
    if (!rows.length || !this._isSteady) {
      return { title: 'Hold still', text: 'Reading your matches. If this list is empty, there is nothing to import yet.' };
    }

    const next = rows.find(row => row.queue && !this.isDone(row));

    if (next) {
      return {
        title: `Open ${next.map}`, text: 'Click this match, then View Game Reports. Any order works, and you can stop after any match.',
        target: area(kReportList.x, kReportList.y + next.middle - kRowHeight / 2, kRingWidth, kRowHeight),
        // A label would cover the match above
        isOption: true
      };
    }

    return isAtBottom ? { title: 'All done', text: 'Press Check my numbers. Nothing is used until you save.' }
      : { title: 'Scroll down', text: 'Every ranked match on screen is done. At the end of the list, press Check my numbers.' };
  }

  private readSummary(page: ReportSummary) {
    const { map, score, date, seconds, heroes, eliminations, assists, deaths } = page;

    if (!map || !score || !seconds || !endOf(date || '', this._now) || !heroes.length || heroes.some(({ hero }) => !hero) ||
      [eliminations, assists, deaths].includes(undefined)) {
      return;
    }

    const key = `${map} ${date}`;

    this._report = this._reports.get(key) || { map, score, date, seconds, eliminations, assists, deaths, heroes: new Map() };
    this._reports.set(key, this._report);
    heroes.forEach(played => this._report.heroes.set(played.hero, played));
  }

  private isReport = ({ map, date }: ReportSummary, report: Report) => report.map === map && report.date === date;

  // Personal doesn't say which match it's from, but a different one would have other numbers
  private fits({ eliminations, assists, deaths, damage, healing, mitigation }: ReportTotals): boolean {
    return !!this._report && this._report.eliminations === eliminations && this._report.assists === assists &&
      this._report.deaths === deaths && ![damage, healing, mitigation].includes(undefined);
  }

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

  private isDone = (row: HistoryRow) => !!this.reportOf(row) || this.isKnown(row);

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
            healed: healing, mitigated: mitigation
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
