import type { Worker } from 'tesseract.js';
import { readMinutes, readNumber, readStat } from '../../lib/digits';
import {
  area, brightest, brightness, cut, darkness, drawInk, emblemColour, invertBright, kDark, kLine, kNamesEnlarged,
  kUnchanged, readLines, readText, redness, whiteness
} from '../../lib/picture';
import type { Area, Picture, TakePicture } from '../../lib/picture';
import { alignRows, closestName } from '../../lib/screen-text';
import { CareerPage, Menu, kHoursList, kListHeight, kLists, seasonOf } from './career-import';
import { kStatPitch, statName } from './hero-stats';
import type { SeasonEmblems } from './emblems';
import type { HeroPage, StatRow } from './hero-stats';

// The Overview page of the Career Profile, captured in one picture so its parts belong together
const kCareer = area(580, 330, 1290, 645);
const kCareerMode = area(585, 332, 255, 33);
const kCareerSeason = area(895, 332, 255, 33);
// Everything the Hero Comparison menu can show, to recognise the page
const kListNames = [
  ...kLists, 'Hero Skill Rating', 'Hero Level', 'Time Played', 'Weapon Accuracy', 'Eliminations per Life',
  'Kill Streak - Best', 'Multikill - Best', 'Avg per 10 Min'
];
const kCareerListName = area(1575, 389, 255, 32);
// Just inside the top of the list's scroll bar, and the background beside it
const kScrollBarTop = area(1864, 445, 5, 6);
const kBesideScrollBar = area(1858, 445, 3, 6);
// The first row covers the top of the bar while the mouse is over it. The bar then still ends here
// when the list is at its top.
const kScrollBarEnd = area(1864, 520, 5, 5);
const kBesideScrollBarEnd = area(1858, 520, 3, 5);
const kBelowScrollBar = area(1864, 530, 5, 4);
const kBesideBelow = area(1858, 530, 3, 4);
// The bar was 24 or more brighter than its background in every picture checked
const kScrollBarContrast = 12;
// The rows grow sideways while the mouse is over them, so both parts leave room for that
export const kCareerList = area(1318, 440, 160, kListHeight);
const kNumbers = { x: 1760, width: 97 };
// Half the height of a number and some space around it, but not the edge of its row
const kHalfNumber = 15;
const kHours = { x: 1740, width: 117 };
// Just above the first hero's rating, which has a dark background, and a part of the View Leaderboard
// button without text. The broken current season shows neither.
const kFirstRating = area(660, 608, 40, 2);
const kLeaderboard = area(1204, 336, 12, 24);
// The bar reaches both of these places only when the list is at its bottom
const kListEnd = [936, 960].map(y => [area(1864, y, 5, 6), area(1858, y, 3, 6)]);
const kRowPitch = 59.25;
// Half the height of a name's letters
const kHalfName = 7;
// The rank table: the middle of each role's row, and of the emblem in each column. The division stands
// beside the emblem, dark on white.
const kRankRows = { Tank: 771, Damage: 826, Support: 881 };
const kRankColumns = { final: 781, high: 978 };
const kDivisionEnlarged = 3;
// The left edge of each menu once it opens, and its options. The edge is dark all the way down,
// while the page behind it is bright, or has bright gaps between the rows of the list. A menu with
// few seasons is short.
const kOpenMenus: { name: Menu['name'], edge: Area, options: Area }[] = [
  { name: 'list', edge: area(1547, 440, 2, 370), options: area(1558, 429, 310, 394) },
  { name: 'season', edge: area(890, 374, 2, 66), options: area(900, 372, 270, 396) },
  { name: 'mode', edge: area(580, 374, 2, 66), options: area(590, 372, 270, 396) }
];
const kOptionHeight = 36;
const kDarkBelow = 90;
// Up to 86 with a rating and 158 without one
const kNoRating = 120;
// 161 or more with the button and -57 without it
const kOrange = 80;
const kModes = [
  'All Modes', 'Quick Play', 'Competitive', 'Stadium Competitive', 'Capture the Flag', 'Deathmatch', 'Duel',
  'Elimination', 'Mischief and Magic', 'Mystery Heroes', 'Play vs AI', 'Quick Play Classic',
  'Stadium Quick Play', 'Team Deathmatch'
];

// The Statistics page, in one picture that leaves out the player's name
const kStatistics = area(40, 320, 1820, 700);
// Its menus are those of the Overview page, moved
const kMenusMoved = { x: -254, y: -6 };
const kHeroName = area(60, 632, 236, 38);
// Parts of the Change Hero button, and of All Heroes and the dark space beside it in the hero picker,
// without text
const kChangeHero = area(56, 690, 30, 36);
const kAllHeroes = area(866, 984, 30, 24);
const kBesideAllHeroes = area(780, 984, 30, 24);
export const kStatTable = area(945, 414, 910, 507);
const kStatNames = area(950, 414, 330, 507);
const kStatTotals = { x: 1325, width: 105 };
const kStatAverages = { x: 1690, width: 90 };
// Just inside both ends of the table's scroll bar, and the background beside them. The bar reaches the lower one
// only when the table is at its bottom. In 46 pictures it was 46 or more brighter there, and up to 4 without it.
const kStatBarTop = [area(1848, 418, 5, 4), area(1856, 418, 5, 4)];
const kStatBarEnd = [area(1848, 908, 5, 6), area(1856, 908, 5, 6)];
// Half the height of a number and some space around it, inside its row
const kHalfStat = 13;
// Its digits are half as high as on the Overview page
const kStatEnlarged = 3;

async function readMenu(
  worker: Worker, picture: Picture, menus = kOpenMenus
): Promise<Menu | undefined> {
  const open = menus.find(({ edge }) => brightest(picture, edge) < kDarkBelow);

  if (!open) {
    return undefined;
  }

  const { name, options: { x, y, width } } = open;
  const lines = await readLines(worker, drawInk(invertBright(whiteness(picture, open.options)), kNamesEnlarged));

  return {
    name, options: lines.map(({ text, middle }) => ({
      name: name === 'season' ? seasonOf(text) : closestName(text, name === 'mode' ? kModes : kListNames),
      area: area(x - 5, Math.round(y + middle - kOptionHeight / 2), width + 10, kOptionHeight)
    })).filter(option => option.name)
  };
}

const isBarAt = (picture: Picture, bar: Area, beside: Area) =>
  brightness(picture, bar) - brightness(picture, beside) > kScrollBarContrast;

// Reads the Overview page of the player's Career Profile, or gives null while another page is
// showing. The player's name isn't in the picture.
export async function readCareerPage(
  worker: Worker, take: TakePicture
): Promise<CareerPage | null> {
  const picture = { image: await take(kCareer), area: kCareer };
  const listText = await readText(worker, picture, kCareerListName, kLine, kDark);
  const modeText = await readText(worker, picture, kCareerMode, kLine, kDark);
  const seasonText = await readText(worker, picture, kCareerSeason, kLine, kDark);
  const list = closestName(listText, kListNames);

  const mode = closestName(modeText, kModes);

  // An open menu can hide one of the two
  if (!list && !mode) {
    return null;
  }

  const page: CareerPage = {
    isCompetitive: mode === 'Competitive', isAllModes: mode === 'All Modes', season: seasonOf(seasonText), list, lines: []
  };

  page.menu = await readMenu(worker, picture);
  page.isCovered = !!page.menu;
  page.isBroken = brightest(picture, kFirstRating) > kNoRating && redness(picture, kLeaderboard) < kOrange;

  // The other menus cover the table
  if (page.isCompetitive && (!page.menu || page.menu.name === 'list')) {
    page.ranks = readRanks(picture);
  }

  if (!page.menu && (kLists.includes(list) || (page.isAllModes && list === kHoursList))) {
    page.isAtTop = isBarAt(picture, kScrollBarTop, kBesideScrollBar) || (
      isBarAt(picture, kScrollBarEnd, kBesideScrollBarEnd) && !isBarAt(picture, kBelowScrollBar, kBesideBelow)
    );

    page.isAtBottom = kListEnd.every(([bar, beside]) => isBarAt(picture, bar, beside));

    // Shorter text is part of a portrait
    const rows = (await readLines(worker, drawInk(whiteness(picture, kCareerList), kNamesEnlarged)))
      .filter(({ text }) => text.replace(/[^a-z]/gi, '').length > 2);
    const middles = alignRows(rows.map(({ middle }) => middle), kRowPitch);
    const { x, width } = list === kHoursList ? kHours : kNumbers;

    page.lines = rows.map(({ text }, i) => {
      const middle = middles[i];
      const number = (list === kHoursList ? readMinutes : readNumber)(whiteness(
        picture, area(x, Math.round(kCareerList.y + middle) - kHalfNumber, width, 2 * kHalfNumber)
      ));

      return { text: `${text} ${number}`, top: middle - kHalfName, bottom: middle + kHalfName };
    });
  }

  return page;
}

function readRanks(picture: Picture): SeasonEmblems {
  const ranks: SeasonEmblems = {};

  Object.entries(kRankRows).forEach(([role, y]) => Object.entries(kRankColumns).forEach(([column, x]) => {
    const division = Number(readStat(darkness(picture, area(x + 15, y - 13, 16, 26), kDivisionEnlarged)));
    const colour = emblemColour(picture, area(x - 16, y - 10, 16, 20));

    if (division >= 1 && division <= 5 && colour) {
      ranks[role] = { ...ranks[role], [column]: { division, colour } };
    }
  }));

  return ranks;
}

const move = (part: Area): Area => ({ ...part, x: part.x + kMenusMoved.x, y: part.y + kMenusMoved.y });

const kStatisticsMenus = kOpenMenus.filter(({ name }) => name !== 'list')
  .map(({ name, edge, options }) => ({ name, edge: move(edge), options: move(options) }));

// Reads the Statistics page of the player's Career Profile, or gives null while another page is
// showing. The player's name isn't in the picture.
export async function readHeroPage(
  worker: Worker, take: TakePicture, heroes: string[]
): Promise<HeroPage | null> {
  const picture = { image: await take(kStatistics), area: kStatistics };

  if (brightness(picture, kAllHeroes) > 200 && brightness(picture, kBesideAllHeroes) < 60) {
    return { isCompetitive: false, isPicking: true, rows: [] };
  }
  if (redness(picture, kChangeHero) < kOrange) {
    return null;
  }

  const mode = closestName(await readText(worker, picture, move(kCareerMode), kLine, kDark), kModes);

  if (!mode) {
    return null;
  }

  const hero = closestName(await readText(worker, picture, kHeroName, kLine, kDark), ['All Heroes', ...heroes]);
  const page: HeroPage = {
    isCompetitive: mode === 'Competitive',
    season: seasonOf(await readText(worker, picture, move(kCareerSeason), kLine, kDark)),
    hero: hero === 'All Heroes' ? undefined : hero,
    menu: await readMenu(worker, picture, kStatisticsMenus),
    rows: []
  };

  if (page.isCompetitive && page.season && page.hero && !page.menu) {
    page.rows = await readStatRows(worker, picture);

    const [hasTop, hasEnd] = [kStatBarTop, kStatBarEnd].map(([bar, beside]) => isBarAt(picture, bar, beside));

    // A table that fits has no bar at all, and room below its last row
    page.isAtBottom = hasEnd || (!hasTop && page.rows[0]?.name === 'Time Played' &&
      page.rows[page.rows.length - 1].middle < kStatTable.height - 2 * kStatPitch);
  }

  return page;
}

async function readStatRows(worker: Worker, picture: Picture): Promise<StatRow[]> {
  const look = { ...kUnchanged, enlarge: kStatEnlarged };
  const lines = (await readLines(worker, cut(picture, kStatNames, look), kStatEnlarged))
    .filter(({ text }) => text.replace(/[^a-z]/gi, '').length > 2);
  const middles = alignRows(lines.map(({ middle }) => middle), kStatPitch);
  const number = ({ x, width }: { x: number, width: number }, middle: number) => {
    const ink = darkness(picture, area(x, Math.round(kStatTable.y + middle) - kHalfStat, width, 2 * kHalfStat), kStatEnlarged);

    return readStat(ink) || readMinutes(ink);
  };

  return lines.map(({ text }, i) => ({
    name: statName(text), total: number(kStatTotals, middles[i]), average: number(kStatAverages, middles[i]),
    middle: middles[i]
  // Rows at the edges can be cut off
  })).filter(({ middle }) => middle > kHalfStat && middle < kStatTable.height - kHalfStat);
}
