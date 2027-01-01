import type { Worker } from 'tesseract.js';
import { readStat } from '../../lib/digits';
import {
  area, brightness, cut, drawInk, kDark, kLight, kLine, kNamesEnlarged, greenness, readLines, readText, redness, whiteness
} from '../../lib/picture';
import type { Area, Picture, TakePicture } from '../../lib/picture';
import { alignRows, closestName } from '../../lib/screen-text';
import { kReportList, readLength, readAgo, readOutcome } from './match-history';
import { heroStatName } from './hero-stats';
import type { HistoryPage, HistoryRow, ReportHero, ReportList, ReportSummary, ReportTotals } from './match-history';

// The tabs at the top tell which page is open, so the Teams page, with other players' names, never
// has to be captured
const kTabs = area(80, 20, 960, 54);
// Below the text of each tab. The open one is blue: 171 or more, and the others 22.
const kOpenTabs = { summary: area(110, 62, 60, 10), teams: area(245, 62, 60, 10), personal: area(350, 62, 60, 10), history: area(560, 62, 60, 10) };
const kBlue = 100;
const isBlue = (picture: Picture, part: Area) => -redness(picture, part) > kBlue;

// The list, without the player's name above it
const kHistory = area(40, 320, 1830, 605);
const kGameReports = area(240, 432, 110, 36);
const kRowPitch = 73;
// The text of a row that is cut off at an edge starts closer to it than this
const kHalfRow = 30;
const kMaps = area(490, kReportList.y, 340, kReportList.height);
const kQueues = area(1095, kReportList.y, 200, kReportList.height);
const kWhen = { x: 1418, width: 228 };
const kResult = { x: 1668, width: 150 };
// Half the height of a line of text and some space around it
const kHalfLine = 14;
// The mode and the queue are this far above and below the middle of a row
const kLineOffset = 11;
// The gaps above and below the selected row glow in light blue: 62 or more greener than red, and the others up to 16.
// shortcut: measured in one picture, check how far it drops when the glow fades out.
const kGlowGaps = [[-39, -38, -37, -36, -35], [33, 34, 35, 36, 37]];
const kGlow = 26;
// The scroll bar reaches the end only when the list is at its bottom, and is missing when everything fits
const kListEnd = [892, 912].map(y => [area(1855, y, 6, 6), area(1846, y, 4, 6)]);
const kScrollBarContrast = 12;
const kFullList = 7;

const kSummary = area(80, 180, 1750, 790);
const kMapTitle = area(1290, 186, 520, 36);
const kHeroes = area(260, 243, 340, 720);
// From the words Play Time up to the other parts of a hero's card
const kAbovePlayTime = { time: 27, share: 94, name: 134 };
const kFacts = area(1330, 660, 420, 130);
const kSummaryCounts = { eliminations: 334, assists: 575, deaths: 816 };

// Its buttons and tiles
const kPersonal = area(50, 205, 1800, 715);
const kButtons = area(62, 205, 290, 715);
// Inside a button, right of most names. The chosen one is blue.
const kButtonEnd = { x: 335, width: 25 };
// On a hero's own page, the first of nine tiles is the hero and the others are stats
const kHeroTime = area(565, 347, 250, 34);
const kHeroTiles = [[1066, 296], [1552, 296], [580, 536], [1066, 536], [1552, 536], [580, 776], [1066, 776], [1552, 776]];
// From the middle of a number to the middle of its name
const kToName = 38;
// All Heroes has the same six tiles for everyone
const kTiles = {
  eliminations: [580, 296], damage: [1066, 296], assists: [580, 536], healing: [1066, 536], deaths: [580, 776], mitigation: [1066, 776]
};
const kDamageName = area(1066, 318, 290, 30);

const capture = async (take: TakePicture, part: Area): Promise<Picture> => ({ image: await take(part), area: part });

const numberAt = (picture: Picture, x: number, y: number) => {
  const text = readStat(whiteness(picture, area(x, y - 17, 230, 34)));

  return text ? Number(text) : undefined;
};

// Reads the match history and the reports opened from it, or gives null while another page is showing
export async function readHistoryPage(
  worker: Worker, take: TakePicture, maps: string[], heroes: string[]
): Promise<HistoryPage | null> {
  const tabs = await capture(take, kTabs);
  const text = await readText(worker, tabs, area(80, 20, 960, 50), kLine);
  const isReport = !!closestName(text, ['Summary Teams Personal']);

  if (!isReport && !closestName(text, ['Overview Progression Statistics History'])) {
    return null;
  }
  if (isReport) {
    return isBlue(tabs, kOpenTabs.summary) ? readSummary(worker, await capture(take, kSummary), maps, heroes)
      : isBlue(tabs, kOpenTabs.personal) ? readPersonal(worker, await capture(take, kPersonal), heroes) : { kind: 'teams' };
  }

  return isBlue(tabs, kOpenTabs.history) ? readReportList(worker, await capture(take, kHistory), maps) : { kind: 'profile' };
}

async function readReportList(worker: Worker, picture: Picture, maps: string[]): Promise<ReportList> {
  const list: ReportList = { kind: 'list', isReports: isBlue(picture, kGameReports), isAtBottom: false, rows: [] };

  if (!list.isReports) {
    return list;
  }

  const names = (await readLines(worker, drawInk(whiteness(picture, kMaps), kNamesEnlarged)))
    .map(({ text, middle }) => ({ map: closestName(text, maps), middle })).filter(({ map }) => map);
  const queues = await readLines(worker, cut(picture, kQueues, { ...kDark, enlarge: kNamesEnlarged }));
  const middles = alignRows(names.map(({ middle }) => middle), kRowPitch).map(Math.round);

  for (let i = 0; i < names.length; i++) {
    const middle = middles[i];

    if (middle >= kHalfRow && middle <= kReportList.height - kHalfRow) {
      const queueAt = (offset: number) => queues.find(line => Math.abs(line.middle - middle - offset) < kLineOffset)?.text || '';
      const row = await readRow(worker, picture, { map: names[i].map, middle, mode: queueAt(-kLineOffset), queue: queueAt(kLineOffset) });

      if (row) {
        list.rows.push(row);
      }
    }
  }

  list.isAtBottom = names.length < kFullList ||
    kListEnd.every(([bar, beside]) => brightness(picture, bar) - brightness(picture, beside) > kScrollBarContrast);

  return list;
}

async function readRow(
  worker: Worker, picture: Picture, { map, middle, ...text }: { map: string, middle: number, mode: string, queue: string }
): Promise<HistoryRow | undefined> {
  const cell = ({ x, width }: { x: number, width: number }) => area(x, kReportList.y + middle - kHalfLine, width, 2 * kHalfLine);
  const queue = closestName(text.queue, ['Role Queue', 'Open Queue']);
  const isRanked = closestName(text.mode, ['Competitive', 'Stadium Competitive']) === 'Competitive';
  const when = await readText(worker, picture, cell(kWhen), kLine, kDark);
  const seconds = readLength(when);
  const outcome = readOutcome((await readLines(worker, drawInk(whiteness(picture, cell(kResult)), kNamesEnlarged)))
    .map(line => line.text).join(' '));

  // A ranked match always says which queue it was
  if (!outcome || !seconds || !text.mode || (isRanked && !queue)) {
    return undefined;
  }

  const isSelected = kGlowGaps.every(gap =>
    gap.some(y => greenness(picture, area(1100, kReportList.y + middle + y, 300, 1)) > kGlow));

  return { map, isSelected, queue: isRanked ? queue.toUpperCase().replace(' ', '_') : undefined, ago: readAgo(when), seconds, ...outcome, middle };
}

async function readSummary(worker: Worker, picture: Picture, maps: string[], heroes: string[]): Promise<ReportSummary> {
  const grey = async (part: Area) => readLines(worker, cut(picture, part, { ...kLight, enlarge: kNamesEnlarged }));
  const facts = (await grey(kFacts)).map(({ text }) => text);
  const fact = (name: string) => facts.find(text => closestName(text.split(':')[0], [name])) || '';
  const [, ours, theirs] = /(\d+)\D+?(\d+)\D*$/.exec(fact('Final Score').replace(/v[s5]/i, '-')) || [];
  const lines = await grey(kHeroes);
  const page: ReportSummary = {
    kind: 'summary', map: closestName(await readText(worker, picture, kMapTitle, kLine), maps),
    score: theirs ? [Number(ours), Number(theirs)] : undefined, date: fact('Date').replace(/^\D+/, '') || undefined,
    seconds: readLength(fact('Game Length')), heroes: []
  };

  lines.filter(({ text }) => closestName(text, ['Play Time'])).forEach(({ middle }) => {
    const number = (above: number) =>
      readStat(whiteness(picture, area(262, Math.round(kHeroes.y + middle) - above - kHalfLine, 200, 2 * kHalfLine)));
    const name = lines.find(line => Math.abs(line.middle - (middle - kAbovePlayTime.name)) < kHalfLine);

    page.heroes.push({
      hero: closestName(name?.text || '', heroes) || '', seconds: readLength(number(kAbovePlayTime.time)) ?? 0,
      share: parseInt(number(kAbovePlayTime.share), 10) || 0
    });
  });

  Object.entries(kSummaryCounts).forEach(([name, y]) => { page[name as keyof typeof kSummaryCounts] = numberAt(picture, 880, y); });

  return page;
}

async function readPersonal(worker: Worker, picture: Picture, heroes: string[]): Promise<HistoryPage> {
  const buttons = (await readLines(worker, drawInk(whiteness(picture, kButtons), kNamesEnlarged)))
    .map(({ text, middle }) => ({ name: closestName(text, ['All Heroes', ...heroes]), middle: kButtons.y + middle }))
    .filter(({ name }) => name);
  const chosen = buttons.find(({ middle }) => isBlue(picture, area(kButtonEnd.x, Math.round(middle) - kHalfLine, kButtonEnd.width, 2 * kHalfLine)));

  if (chosen?.name === 'All Heroes') {
    const page: ReportTotals = { kind: 'totals', buttons };

    // The tiles of the page before can still be there
    if (closestName(await readText(worker, picture, kDamageName, kLine), ['Hero Damage Done'])) {
      Object.entries(kTiles).forEach(([name, [x, y]]) => { page[name as keyof typeof kTiles] = numberAt(picture, x, y); });
    }

    return page;
  }

  const page: ReportHero = { kind: 'personal', buttons, hero: chosen?.name, seconds: readLength(readStat(whiteness(picture, kHeroTime))), stats: {} };

  for (const [x, y] of chosen ? kHeroTiles : []) {
    const name = heroStatName(await readText(worker, picture, area(x, y + kToName - kHalfLine, 290, 2 * kHalfLine), kLine));

    if (name) {
      page.stats[name] = readStat(whiteness(picture, area(x, y - 17, 230, 34)));
    }
  }

  return page;
}
