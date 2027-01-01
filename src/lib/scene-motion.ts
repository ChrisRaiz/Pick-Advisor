// How a hero's picture moves so that they seem to stand, breathe and turn

export interface RowMotion {
  // In pixels
  x: number;
  y: number;
  // Part of the width to add
  wider: number;
  // How far the nearest parts move to the right of the farthest, in pixels
  turned: number;
}

// Heights go from 0 at the bottom to 1 at the top
export function rowMotion(height: number, time: number): Omit<RowMotion, 'turned'> {
  const breath = Math.sin(time * 1.55);

  return {
    // The weight shifts slowly, and the head follows the body a little later
    x: 3.6 * height ** 1.7 * Math.sin(time * 0.62 - height * 0.9) + 1.2 * height ** 3 * Math.sin(time * 1.13),
    // The chest rises, and everything above it goes along
    y: 2.6 * breath * smooth(height / 0.55),
    // Shoulders widen with the breath
    wider: 0.005 * breath * Math.exp(-(((height - 0.45) / 0.2) ** 2))
  };
}

function smooth(value: number) {
  const at = Math.max(0, Math.min(1, value));

  return at * at * (3 - 2 * at);
}

// Where to draw a picture so that it fills a box, with what's cut off shared out like CSS object-position
export function cover(width: number, height: number, boxWidth: number, boxHeight: number, atX: number, atY: number) {
  const scale = Math.max(boxWidth / width, boxHeight / height);

  return { x: (boxWidth - width * scale) * atX, y: (boxHeight - height * scale) * atY, width: width * scale, height: height * scale };
}

export interface DepthPicture {
  width: number;
  height: number;
  // Red, green, blue and opacity in one number, as in ImageData
  colours: Uint32Array;
  // 0 for the farthest part to 255 for the nearest
  near: Uint8Array;
  // The first and last column of each row that isn't empty, from edgesOf
  edges: Int32Array;
}

export function edgesOf(colours: Uint32Array, width: number, height: number): Int32Array {
  const edges = new Int32Array(height * 2);

  for (let row = 0; row < height; row++) {
    let first = 0;
    let last = width - 1;

    while (first < width && colours[row * width + first] >>> 24 === 0) first++;
    while (last > first && colours[row * width + last] >>> 24 === 0) last--;

    edges[row * 2] = first;
    edges[row * 2 + 1] = last;
  }

  return edges;
}

// Two colours in one step, by 0 to 256 parts of the second. Two of the four parts are worked on at a time.
export function mix(a: number, b: number, part: number): number {
  const even = Math.imul(a & 0xff00ff, 256 - part) + Math.imul(b & 0xff00ff, part);
  const odd = Math.imul((a >>> 8) & 0xff00ff, 256 - part) + Math.imul((b >>> 8) & 0xff00ff, part);

  return (((even >>> 8) & 0xff00ff) | (odd & 0xff00ff00)) >>> 0;
}

// Draws the picture as if it had turned. For each pixel it looks up which part of the picture ends up there.
export function turn({ width, height, colours, near, edges }: DepthPicture, out: Uint32Array, motion: (row: number) => RowMotion) {
  out.fill(0);

  for (let row = 0; row < height; row++) {
    const { x, y, wider, turned } = motion(row);
    const fromY = Math.max(0, Math.min(height - 1, row + y));
    const topRow = Math.floor(fromY);
    const belowRow = Math.min(height - 1, topRow + 1);
    const top = topRow * width;
    const below = belowRow * width;
    const partY = Math.round((fromY - topRow) * 256);
    const scale = 1 / (1 + wider);
    const perStep = turned / 255;
    const start = width / 2 - (width / 2 + x) * scale + turned / 2;
    const to = row * width;
    // The farthest anything in this row can move
    const reach = Math.ceil(Math.abs(turned) + Math.abs(x) + Math.abs(wider) * width) + 1;
    const first = Math.max(0, Math.min(edges[topRow * 2], edges[belowRow * 2]) - reach);
    const last = Math.min(width - 1, Math.max(edges[topRow * 2 + 1], edges[belowRow * 2 + 1]) + reach);

    for (let column = first; column <= last; column++) {
      const straight = column * scale + start;
      // The depth at the place found first leads close to the right one, and once more is close enough
      let from = straight - near[top + clamp(straight, width)] * perStep;

      from = straight - near[top + clamp(from, width)] * perStep;

      if (from < 0 || from >= width) {
        continue;
      }

      const left = from | 0;
      const partX = ((from - left) * 256) | 0;
      const a = colours[top + left];
      const right = left + 1 < width ? left + 1 : left;
      const b = colours[top + right];
      const c = colours[below + left];
      const d = colours[below + right];

      if ((a | b | c | d) >>> 24) {
        out[to + column] = mix(mix(a, b, partX), mix(c, d, partX), partY);
      }
    }
  }
}

const clamp = (value: number, width: number) => value < 0 ? 0 : value >= width ? width - 1 : value | 0;
