import type { Worker } from 'tesseract.js';
import { bansFrom, closestName, Score } from './screen-text';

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

// Tesseract's page segmentation modes
const kLine = '7';
const kBlock = '6';
const kWord = '8';

function cut(picture: Picture, part: Area, digits: boolean): HTMLCanvasElement {
  const enlarge = digits ? 1 : 3;
  const margin = digits ? 20 : 0;
  const { image, area: whole } = picture;
  const scale = image.naturalHeight / whole.height;
  const canvas = document.createElement('canvas');

  canvas.width = part.width * enlarge + 2 * margin;
  canvas.height = part.height * enlarge + 2 * margin;

  const context = canvas.getContext('2d');

  // Dark letters on a light background read best
  context.fillStyle = 'white';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.filter = `grayscale(1) invert(1) contrast(${digits ? 6 : 2})`;

  if (digits) {
    // Straightens the slanted score
    context.transform(1, 0, 0.2, 1, -0.1 * canvas.height, 0);
  }

  context.drawImage(
    image,
    (part.x - whole.x) * scale, (part.y - whole.y) * scale, part.width * scale, part.height * scale,
    margin, margin, part.width * enlarge, part.height * enlarge
  );

  return canvas;
}

async function readText(
  worker: Worker, picture: Picture, part: Area, layout: string, digits = false
) {
  await worker.setParameters({
    tessedit_pageseg_mode: layout as any,
    tessedit_char_whitelist: digits ? '0123456789' : ''
  });

  return (await worker.recognize(cut(picture, part, digits))).data.text.trim();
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
  const ours = await readText(worker, picture, kScores[0], kWord, true);
  const theirs = await readText(worker, picture, kScores[1], kWord, true);

  console.log(`Final score text: "${ours}" and "${theirs}"`);

  return /^\d$/.test(ours) && /^\d$/.test(theirs)
    ? { final_score: [Number(ours), Number(theirs)] } : {};
}
