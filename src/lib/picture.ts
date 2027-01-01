import type { OutputFormats, Page, Worker } from 'tesseract.js';
import type { Ink } from './digits';
import { ReadOnce } from './read-once';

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

export interface Picture {
  image: HTMLImageElement;
  area: Area;
}

// Red, green and blue, each from 0 to 255
export type Colour = [red: number, green: number, blue: number];

export const area = (x: number, y: number, width: number, height: number): Area => ({ x, y, width, height });

export const kNamesEnlarged = 2;

// How to prepare a picture for reading. Dark letters on a light background read best.
export interface Look {
  enlarge: number;
  contrast: number;
  invert: 0 | 1;
  margin: number;
  // Straightens slanted text
  slant: number;
}

export const kLight: Look = { enlarge: 3, contrast: 2, invert: 1, margin: 0, slant: 0 };
export const kDark: Look = { ...kLight, invert: 0 };
export const kUnchanged: Look = { enlarge: 1, contrast: 1, invert: 0, margin: 0, slant: 0 };
export const kDigits: Look = { enlarge: 1, contrast: 6, invert: 1, margin: 20, slant: 0.2 };

// Tesseract's page segmentation modes
export const kLine = '7';
export const kBlock = '6';
export const kWord = '8';

export function cut(picture: Picture, part: Area, look: Look, grey = true): HTMLCanvasElement {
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
export function whiteness(picture: Picture, part: Area): Ink {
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
export function drawInk({ width, height, pixels }: Ink, enlarge: number): HTMLCanvasElement {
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
export function invertBright({ width, height, pixels }: Ink): Ink {
  const all = Array.from(pixels);
  // The first pixels are beside the text, so wide letters don't count as a bright background
  const isBright = Array.from({ length: height }, (_, y) => all[y * width + 1] > 0.5);

  return { width, height, pixels: all.map((pixel, i) => isBright[Math.floor(i / width)] ? 1 - pixel : pixel) };
}

export function brightest(picture: Picture, part: Area): number {
  const { data } = cut(picture, part, kUnchanged).getContext('2d')
    .getImageData(0, 0, part.width, part.height);

  return data.reduce((most, value, i) => i % 4 ? most : Math.max(most, value), 0);
}

// The average from 0 (black) to 255 (white)
export function brightness(picture: Picture, part: Area): number {
  const { data } = cut(picture, part, kUnchanged).getContext('2d')
    .getImageData(0, 0, part.width, part.height);

  // The picture is grey, so one colour of each pixel is enough
  return data.reduce((sum, value, i) => i % 4 ? sum : sum + value, 0) / (part.width * part.height);
}

// A few screens full of text
const known = new ReadOnce<Page>(200);

// The same pixels always give the same text
function recognize(worker: Worker, canvas: HTMLCanvasElement, layout: string, letters: string, output?: Partial<OutputFormats>): Promise<Page> {
  const { width, height } = canvas;
  const { data } = canvas.getContext('2d').getImageData(0, 0, width, height);

  return known.get(`${layout} ${letters} ${width} ${Object.keys(output || {})}`, data, async () => {
    await worker.setParameters({ tessedit_pageseg_mode: layout as any, tessedit_char_whitelist: letters });

    return (await worker.recognize(canvas, {}, output)).data;
  });
}

export async function readText(
  worker: Worker, picture: Picture, part: Area, layout: string, look = kLight
) {
  return (await recognize(worker, cut(picture, part, look), layout, look === kDigits ? '0123456789' : '')).text.trim();
}

// How dark each pixel is, from 0 to 1, enlarged. For dark text on light rows.
export function darkness(picture: Picture, part: Area, enlarge: number): Ink {
  const { width, height, data } = cut(picture, part, { ...kUnchanged, enlarge }, false)
    .getContext('2d').getImageData(0, 0, part.width * enlarge, part.height * enlarge);

  return {
    width, height, pixels: Array.from({ length: width * height }, (_, i) =>
      Math.max(0, Math.min(1, (170 - Math.max(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])) / 90)))
  };
}

// The lines of text in a part of the picture, with the middle of each in that part
export async function readLines(worker: Worker, picture: HTMLCanvasElement, enlarged = kNamesEnlarged) {
  const data = await recognize(worker, picture, kBlock, '', { text: true, blocks: true });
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

// The average colour of an emblem on its dark background, or nothing if there is none
export function emblemColour(picture: Picture, part: Area): Colour | undefined {
  const { data } = cut(picture, part, kUnchanged, false).getContext('2d')
    .getImageData(0, 0, part.width, part.height);
  const sum: Colour = [0, 0, 0];
  let count = 0;

  for (let i = 0; i < data.length; i += 4) {
    if (Math.max(data[i], data[i + 1], data[i + 2]) > 110) {
      sum.forEach((_, colour) => { sum[colour] += data[i + colour]; });
      count++;
    }
  }

  return count ? sum.map(value => Math.round(value / count)) as Colour : undefined;
}

// How much more of one colour than of another
function excess(picture: Picture, part: Area, more: number, less: number): number {
  const { data } = cut(picture, part, kUnchanged, false).getContext('2d')
    .getImageData(0, 0, part.width, part.height);

  return data.reduce((sum, value, i) => sum + (i % 4 === more ? value : i % 4 === less ? -value : 0), 0) /
    (part.width * part.height);
}

// Over blue. The page behind is blue, and the button is orange.
export const redness = (picture: Picture, part: Area) => excess(picture, part, 0, 2);
// Over red
export const greenness = (picture: Picture, part: Area) => excess(picture, part, 1, 0);
