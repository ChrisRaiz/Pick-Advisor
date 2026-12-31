import type { Worker } from 'tesseract.js';
import { CareerPage, Menu, kHoursList, kListHeight, kLists, seasonOf } from './career-import';
import { readMinutes, readNumber, readStat } from '../../lib/digits';
import type { Ink } from '../../lib/digits';
import { kStatPitch, statName } from './hero-stats';
import type { HeroPage, StatRow } from './hero-stats';
import { alignRows, bansFrom, closestName, Score } from '../../lib/screen-text';

export interface ScreenInfo {
  map_options?: string[];
  // Missing or null means not read
  bans?: string[] | null;
  final_score?: Score;
}

// Places are for a 1920x1080 picture. The game centres its menus and sizes them by height, so
// other sizes are scaled and centred to match.
// shortcut: only checked at 1920x1080 in English, check others before release.
export const kWidth = 1920;
export const kHeight = 1080;

export interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Pictures cover only the area that is about to be read
export type TakePicture = (area: Area) => Promise<HTMLImageElement>;

interface Picture {
  image: HTMLImageElement;
  area: Area;
}

const area = (x: number, y: number, width: number, height: number): Area => ({ x, y, width, height });

const kTitle = area(700, 60, 520, 140);
const kMapRow = area(370, 570, 1220, 34);
const kMapNames = [370, 800, 1230].map(x => area(x, 570, 360, 34));
const kBanRow = area(380, 580, 1160, 40);
const kBanNames = [380, 700, 1020, 1340].map(x => area(x, 580, 200, 40));
const kScore = area(800, 615, 320, 250);
const kScoreTitle = area(800, 800, 320, 65);
const kScores = [810, 995].map(x => area(x, 615, 115, 115));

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
const kNamesEnlarged = 2;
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
// Half the height of a number and some space around it, inside its row
const kHalfStat = 13;
// Its digits are half as high as on the Overview page
const kStatEnlarged = 3;

// How to prepare a picture for reading. Dark letters on a light background read best.
interface Look {
  enlarge: number;
  contrast: number;
  invert: 0 | 1;
  margin: number;
  // Straightens slanted text
  slant: number;
}

const kLight: Look = { enlarge: 3, contrast: 2, invert: 1, margin: 0, slant: 0 };
const kDark: Look = { ...kLight, invert: 0 };
const kUnchanged: Look = { enlarge: 1, contrast: 1, invert: 0, margin: 0, slant: 0 };
const kDigits: Look = { enlarge: 1, contrast: 6, invert: 1, margin: 20, slant: 0.2 };

// Tesseract's page segmentation modes
const kLine = '7';
const kBlock = '6';
const kWord = '8';

function cut(picture: Picture, part: Area, look: Look, grey = true): HTMLCanvasElement {
  const { enlarge, contrast, invert, margin, slant } = look;
  const { image, area: whole } = picture;
  const scale = image.naturalHeight / whole.height;
  const canvas = document.createElement('canvas');

  canvas.width = part.width * enlarge + 2 * margin;
  canvas.height = part.height * enlarge + 2 * margin;

  const context = canvas.getContext('2d');

  context.fillStyle = 'white';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.filter = `grayscale(${grey ? 1 : 0}) invert(${invert}) contrast(${contrast})`;
  context.transform(1, 0, slant, 1, -slant / 2 * canvas.height, 0);
  context.drawImage(
    image,
    (part.x - whole.x) * scale, (part.y - whole.y) * scale, part.width * scale, part.height * scale,
    margin, margin, part.width * enlarge, part.height * enlarge
  );

  return canvas;
}

// How white each pixel is, from 0 to 1. The text is white, and the bars behind it can be bright
// but are always coloured or grey.
function whiteness(picture: Picture, part: Area): Ink {
  const { width, height, data } = cut(picture, part, kUnchanged, false).getContext('2d')
    .getImageData(0, 0, part.width, part.height);

  return {
    width, height, pixels: Array.from({ length: width * height }, (_, i) => {
      const darkest = Math.min(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);

      return Math.max(0, Math.min(1, (darkest - 150) / 80));
    })
  };
}

// Dark on white, which the text reader does best with
function drawInk({ width, height, pixels }: Ink, enlarge: number): HTMLCanvasElement {
  const [small, large] = [1, enlarge].map(size => {
    const canvas = document.createElement('canvas');

    canvas.width = width * size;
    canvas.height = height * size;

    return canvas;
  });
  const context = small.getContext('2d');
  const image = context.createImageData(width, height);

  for (let i = 0; i < width * height; i++) {
    image.data.fill(255 * (1 - pixels[i]), i * 4, i * 4 + 3);
    image.data[i * 4 + 3] = 255;
  }

  context.putImageData(image, 0, 0);

  const target = large.getContext('2d');

  target.imageSmoothingQuality = 'high';
  target.drawImage(small, 0, 0, large.width, large.height);

  return large;
}

// The option under the mouse is dark on white instead
function invertBright({ width, height, pixels }: Ink): Ink {
  const all = Array.from(pixels);
  // The first pixels are beside the text, so wide letters don't count as a bright background
  const isBright = Array.from({ length: height }, (_, y) => all[y * width + 1] > 0.5);

  return { width, height, pixels: all.map((pixel, i) => isBright[Math.floor(i / width)] ? 1 - pixel : pixel) };
}

function brightest(picture: Picture, part: Area): number {
  const { data } = cut(picture, part, kUnchanged).getContext('2d')
    .getImageData(0, 0, part.width, part.height);

  return data.reduce((most, value, i) => i % 4 ? most : Math.max(most, value), 0);
}

// The average from 0 (black) to 255 (white)
function brightness(picture: Picture, part: Area): number {
  const { data } = cut(picture, part, kUnchanged).getContext('2d')
    .getImageData(0, 0, part.width, part.height);

  // The picture is grey, so one colour of each pixel is enough
  return data.reduce((sum, value, i) => i % 4 ? sum : sum + value, 0) / (part.width * part.height);
}

async function readText(
  worker: Worker, picture: Picture, part: Area, layout: string, look = kLight
) {
  await worker.setParameters({
    tessedit_pageseg_mode: layout as any,
    tessedit_char_whitelist: look === kDigits ? '0123456789' : ''
  });

  return (await worker.recognize(cut(picture, part, look))).data.text.trim();
}

// Names appear one by one and only stay for a few seconds, so each is kept once it's readable.
// Gives the text of the places without a name.
async function readNames(
  worker: Worker, take: TakePicture, row: Area, parts: Area[], names: string[], found: string[]
): Promise<string[]> {
  const texts = parts.map(() => '');
  const picture = { image: await take(row), area: row };

  for (let i = 0; i < parts.length; i++) {
    if (!found[i]) {
      const text = texts[i] = await readText(worker, picture, parts[i], kLine);

      found[i] = closestName(text, names);

      if (text && !found[i]) {
        console.log(`Not a known name: "${text}"`);
      }
    }
  }

  return texts;
}

// Reads one picture. Gives null while the screen it looks for isn't showing, and an empty
// result while that screen is showing but not readable yet.
export type ReadScreen = (worker: Worker, take: TakePicture) => Promise<ScreenInfo | null>;

// Reads the map vote and the ban results
export function menuReader(maps: string[], heroes: string[]): ReadScreen {
  let mapsFound: string[] = [];
  let bansFound: string[] = [];

  return async (worker, take) => {
    const picture = { image: await take(kTitle), area: kTitle };
    const title = closestName(
      await readText(worker, picture, kTitle, kBlock), ['Vote for a map', 'Selecting map', 'Ban results']
    );

    if (title === 'Ban results') {
      const texts = await readNames(worker, take, kBanRow, kBanNames, heroes, bansFound);

      return { bans: bansFrom(bansFound, texts) };
    }

    bansFound = [];

    if (!title) {
      mapsFound = [];
      return null;
    }

    await readNames(worker, take, kMapRow, kMapNames, maps, mapsFound);

    // A new vote clears bans from a lobby that was cancelled
    return kMapNames.every((_, i) => mapsFound[i]) ? { map_options: mapsFound, bans: null } : {};
  };
}

export async function readFinalScore(
  worker: Worker, take: TakePicture
): Promise<ScreenInfo | null> {
  const picture = { image: await take(kScore), area: kScore };

  if (!closestName(await readText(worker, picture, kScoreTitle, kLine), ['Final score'])) {
    return null;
  }

  // shortcut: a 7 can be read as a 1, and scoreFits only catches it for the winning side.
  // Fix it if real matches reach 7.
  const ours = await readText(worker, picture, kScores[0], kWord, kDigits);
  const theirs = await readText(worker, picture, kScores[1], kWord, kDigits);

  console.log(`Final score text: "${ours}" and "${theirs}"`);

  return /^\d$/.test(ours) && /^\d$/.test(theirs)
    ? { final_score: [Number(ours), Number(theirs)] } : {};
}

// How dark each pixel is, from 0 to 1, enlarged. For dark text on the light rows of the Statistics page.
function darkness(picture: Picture, part: Area): Ink {
  const { width, height, data } = cut(picture, part, { ...kUnchanged, enlarge: kStatEnlarged }, false)
    .getContext('2d').getImageData(0, 0, part.width * kStatEnlarged, part.height * kStatEnlarged);

  return {
    width, height, pixels: Array.from({ length: width * height }, (_, i) =>
      Math.max(0, Math.min(1, (170 - Math.max(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])) / 90)))
  };
}

// The lines of text in a part of the picture, with the middle of each in that part
async function readLines(worker: Worker, picture: HTMLCanvasElement, enlarged = kNamesEnlarged) {
  await worker.setParameters({ tessedit_pageseg_mode: kBlock as any, tessedit_char_whitelist: '' });

  const { data } = await worker.recognize(picture, {}, { text: true, blocks: true });
  const found: { text: string, middle: number }[] = [];

  (data.blocks || []).forEach(block => block.paragraphs.forEach(({ lines }) => lines.forEach(
    ({ text, bbox, words }) => {
      // Bits of a portrait can end up in the line, so only its longest word gives its place
      const box = words.reduce((a, b) => b.text.length > a.text.length ? b : a, { text: '', bbox }).bbox;

      found.push({ text: text.trim(), middle: (box.y0 + box.y1) / 2 / enlarged });
    }
  )));

  return found;
}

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

// How much more red than blue. The page behind is blue, and the button is orange.
function redness(picture: Picture, part: Area): number {
  const { data } = cut(picture, part, kUnchanged, false).getContext('2d')
    .getImageData(0, 0, part.width, part.height);

  return data.reduce((sum, value, i) => sum + (i % 4 === 0 ? value : i % 4 === 2 ? -value : 0), 0) /
    (part.width * part.height);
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
  }

  return page;
}

async function readStatRows(worker: Worker, picture: Picture): Promise<StatRow[]> {
  const look = { ...kUnchanged, enlarge: kStatEnlarged };
  const lines = (await readLines(worker, cut(picture, kStatNames, look), kStatEnlarged))
    .filter(({ text }) => text.replace(/[^a-z]/gi, '').length > 2);
  const middles = alignRows(lines.map(({ middle }) => middle), kStatPitch);
  const number = ({ x, width }: { x: number, width: number }, middle: number) => {
    const ink = darkness(picture, area(x, Math.round(kStatTable.y + middle) - kHalfStat, width, 2 * kHalfStat));

    return readStat(ink) || readMinutes(ink);
  };

  return lines.map(({ text }, i) => ({
    name: statName(text), total: number(kStatTotals, middles[i]), average: number(kStatAverages, middles[i]),
    middle: middles[i]
  // Rows at the edges can be cut off
  })).filter(({ middle }) => middle > kHalfStat && middle < kStatTable.height - kHalfStat);
}
