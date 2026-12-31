// Reads numbers in the game's own font by comparing the shape of each digit with known ones.
// Text recognition is unreliable here: it reads a lone 6 as a bracket, and 10 as 00.

// A shape is this many cells wide and high, each from 0 (empty) to 9 (full)
export const kShapeWidth = 12;
export const kShapeHeight = 12;
// How much of a pixel has to be filled to count as part of a digit
const kInk = 0.5;
// Shorter parts are specks. The game's digits are 16 pixels high at 1920x1080.
const kLowest = 9;
const kThinnest = 3;
// The most a shape can differ from a digit. In 1158 digits from the game, whole and moved by part
// of a pixel, the right one differed by up to 1309, and by at most 0.71 times as much as the next.
const kFurthest = 1500;
const kClearlyCloser = 0.8;
// Its thin lines change more with the row's position, but no digit comes within 1900 of it
const kFurthestPercent = 1700;

// The average of each digit in pictures of the game, row by row
export const kDigitShapes: Record<string, string> = {
  '0':
    '001688886100005973389600027941138720048720017840069500016960069500005960' +
    '069500005960069610016960038820028830016952259610003898898300000268862000',
  '1':
    '000189981000000035981000000012981000000001881000000001881000000001881000' +
    '000001881000000001881000000001881000000001881000000001881000000001761000',
  '2':
    '001699999200002994389820015971127920014420007920001100027920000000068610' +
    '000000498200000002995100000018961000000269922200001499988720002788888820',
  '3':
    '000579995100003875479500003740049800001320029800000002468500000003998200' +
    '000001678400000000039800001110019800007951139700003899899600000389986000',
  '4':
    '000000597100000004997100000036997100000067887100000585587100003862487100' +
    '016942598310048965798640077777899770000000487200000000487100000000256000',
  '5':
    '000599998200000595122000000694000000000796310000002898875000002455698300' +
    '001000169700000000039810001000149710004322488500007988998100000588730000',
  '6':
    '000005970000000069730000000389510000000698410000005899876300007965469620' +
    '038830027860068820015990048820016980006942249730004898898500000046652000',
  '7':
    '028888888730013444689510001111598300000001795100000004862000000026941000' +
    '000159610000000378400000001597100000003883000000016861000000026620000000',
  '8':
    '001699998100005983399610005961159710005960159710002887788300001799998100' +
    '003885588510005960159810017950028810015972259710004999899400000389983000',
  '9':
    '000699997200007985359710017941126870048920003990027920015990017963247860' +
    '003787689720000366898500000001596000000004983000000026970000000058400000',
  '%':
    '778300001840116410017610106620147300106720373000106512651354337315623656' +
    '554257326513110375017200001641017100016620017302058300016626264000002554',
};

export interface Ink {
  width: number;
  height: number;
  // How much of each pixel is filled, from 0 to 1, row by row
  pixels: ArrayLike<number>;
}

// The first letter of hours, minutes and seconds
export const kUnitShapes: Record<string, string> = {
  H:
    '099200002990099200002990099200002990099200002990099644446990099878778990' +
    '099655556990099200003990099200002990099200002990099200002990099200002990',
  M:
    '599200002991899200015997999720028998999920029999999941368799996873487499' +
    '982795597289962696696279931389971139910079970009900079860009900005500009',
  S:
    '000289994000001898894000002982242000003981000000002996100000001698641000' +
    '000256996100000003799200000100189300001422388300002997997100002899982000'
};

interface Shape {
  left: number;
  right: number;
  top: number;
  bottom: number;
  // Whether it's more than one piece, above each other
  isSplit: boolean;
  cells: number[];
}

// Digits are 1 to 3 pixels apart, or 5 after a 1. The unit follows after 5 or more.
const kWordGap = 5;

// How much a shape differs from a known one
const difference = (cells: number[], shape: string) =>
  cells.reduce((sum, cell, i) => sum + (cell - Number(shape[i])) ** 2, 0);

const leastDifference = (cells: number[], known: Record<string, string>) =>
  Math.min(...Object.values(known).map(shape => difference(cells, shape)));

function closest(cells: number[], known: Record<string, string>): string {
  let best = '';
  let bestDifference = Infinity;
  let nextDifference = Infinity;

  Object.keys(known).forEach(name => {
    const by = difference(cells, known[name]);

    if (by < bestDifference) {
      best = name;
      nextDifference = bestDifference;
      bestDifference = by;
    } else {
      nextDifference = Math.min(nextDifference, by);
    }
  });

  return bestDifference < (best === '%' ? kFurthestPercent : kFurthest) &&
    bestDifference < nextDifference * kClearlyCloser ? best : '';
}

// Minutes from a time such as '9 HRS', '47 MINS' or '0', or nothing if it can't be read. Seconds
// count as none.
export function readMinutes(ink: Ink): string {
  const shapes = shapesIn(ink);
  const unitAt = shapes.findIndex(({ left, cells }, i) => i > 0 && left - shapes[i - 1].right >= kWordGap &&
    leastDifference(cells, kUnitShapes) < leastDifference(cells, kDigitShapes));
  const digits = (unitAt < 0 ? shapes : shapes.slice(0, unitAt))
    .map(({ cells }) => closest(cells, kDigitShapes));
  const time = digits.every(digit => /\d/.test(digit)) ? digits.join('') : '';

  if (!time || unitAt < 0) {
    return time === '0' ? time : '';
  }

  const unit = closest(shapes[unitAt].cells, kUnitShapes);

  return unit === 'H' ? String(Number(time) * 60) : unit === 'M' ? time : unit && '0';
}

// The number, with its percent sign if it has one, or nothing if any part isn't a digit
export function readNumber(ink: Ink): string {
  const digits = shapesIn(ink).map(({ cells }) => closest(cells, kDigitShapes));

  return digits.every(digit => digit) && /^\d+%?$/.test(digits.join('')) ? digits.join('') : '';
}

// A number from the Statistics page, such as '18.55', '9330' for 9,330, '01:05' or '55%', or nothing
// if any part of it isn't clear
export function readStat(ink: Ink): string {
  const parts = partsIn(ink);
  const tallest = Math.max(0, ...parts.map(({ top, bottom }) => bottom - top));
  const digits = parts.filter(({ top, bottom, isSplit }) => !isSplit && bottom - top > tallest * 0.7);
  const base = Math.max(...digits.map(({ bottom }) => bottom));
  const text = parts.map(part => {
    if (digits.includes(part)) {
      return closest(part.cells, kDigitShapes) || '?';
    }

    // A comma hangs below the digits, and a colon is two dots
    return part.isSplit ? ':' : part.bottom - base > tallest * 0.1 ? '' : part.top > base - tallest / 2 ? '.' : '?';
  }).join('');

  return /^(\d+(\.\d+)?%?|\d+:\d\d)$/.test(text) ? text : '';
}

// The digits and letters in a picture of one number, from left to right
export function shapesIn(ink: Ink): Shape[] {
  // Anything thin or touching the edge is the background past the end of the row
  return partsIn(ink).filter(({ left, right, top, bottom }) =>
    right - left >= kThinnest && bottom - top >= kLowest && top > 0 && bottom < ink.height);
}

// Everything that has an empty column on both sides
function partsIn({ width, height, pixels }: Ink): Shape[] {
  const shapes: Shape[] = [];
  const at = (x: number, y: number) => x < width && y < height ? pixels[y * width + x] : 0;
  const isEmpty = (x: number) => {
    for (let y = 0; y < height; y++) {
      if (at(x, y) >= kInk) {
        return false;
      }
    }

    return true;
  };

  for (let left = 0; left < width; left++) {
    if (isEmpty(left)) {
      continue;
    }

    let right = left + 1;

    while (right < width && !isEmpty(right)) {
      right++;
    }

    const rows = Array.from({ length: height }, (_, y) => y).filter(y => {
      for (let x = left; x < right; x++) {
        if (at(x, y) >= kInk) {
          return true;
        }
      }

      return false;
    });

    const [top, bottom] = [rows[0], rows[rows.length - 1] + 1];

    shapes.push({
      left, right, top, bottom, isSplit: rows.length < (bottom - top) * 0.8,
      cells: shape(at, left, right, top, bottom)
    });

    left = right;
  }

  return shapes;
}

// Scales by height only, so that a 1 stays narrow
function shape(
  at: (x: number, y: number) => number, left: number, right: number, top: number, bottom: number
): number[] {
  const cell = (bottom - top) / kShapeHeight;
  const start = (left + right - kShapeWidth * cell) / 2;
  const kSamples = 4;

  return Array.from({ length: kShapeWidth * kShapeHeight }, (_, i) => {
    let sum = 0;

    for (let s = 0; s < kSamples * kSamples; s++) {
      const x = Math.floor(start + (i % kShapeWidth + (s % kSamples + 0.5) / kSamples) * cell);
      const y = Math.floor(
        top + (Math.floor(i / kShapeWidth) + (Math.floor(s / kSamples) + 0.5) / kSamples) * cell
      );

      sum += x >= left && x < right ? at(x, y) : 0;
    }

    return Math.round(9 * sum / (kSamples * kSamples));
  });
}
