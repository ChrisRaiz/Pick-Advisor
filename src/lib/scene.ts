import { onWatched } from './animate';
import { cover, edgesOf, rowMotion, turn } from './scene-motion';
import type { DepthPicture } from './scene-motion';

const kFrame = 1000 / 24;
// At most a quarter of a processor core. A slow one gets fewer pictures a second.
const kRest = 3;
// Room at the edges, so that moving shows no gap
const kRoom = 14;
const kSpecks = 22;
// Every hero stands to the right of this, as a part of the width
const kHeroFrom = 0.24;
// How far the nearest parts of a hero move against the farthest when they turn all the way, in pixels
const kTurn = 34;

// How much of the picture shows at a place, from 0 to 1. It's clear on the left where the text is, and at the other
// edges.
type Fade = [place: number, opacity: number][];

const kAcross: Fade = [[0.04, 0], [0.32, 0.33], [0.64, 1], [0.92, 1], [0.99, 0]];
const kDown: Fade = [[0.38, 1], [0.66, 0.53], [0.96, 0]];

function fadeAt(fade: Fade, place: number): number {
  const next = fade.findIndex(([at]) => at >= place);

  if (next <= 0) {
    return fade[next ? fade.length - 1 : 0][1];
  }

  const [[from, low], [to, high]] = [fade[next - 1], fade[next]];

  return low + (high - low) * (place - from) / (to - from);
}

export interface SceneParts {
  scene: string;
  // For a hero that moves: what's behind them, and their outline above how near each part is
  behind?: string;
  shape?: string;
  isDim?: boolean;
}

function load(src: string | undefined): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    if (!src) {
      resolve(null);
      return;
    }

    const image = new Image();

    image.onload = () => resolve(image);
    // The pictures are optional
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

const sized = (width: number, height: number) => Object.assign(document.createElement('canvas'), { width, height });

// The background at its final size. Done once, since doing it for every frame would be slow without a graphics card.
function prepareBack(image: HTMLImageElement, width: number, height: number, room: number, isDim: boolean): HTMLCanvasElement {
  const canvas = sized(width + 2 * room, height + 2 * room);
  const context = canvas.getContext('2d');
  const at = cover(image.width, image.height, width, height, 0.6, 0.18);

  context.imageSmoothingQuality = 'high';
  context.filter = isDim ? 'brightness(.55) saturate(.8)' : 'none';
  // Larger by the room around it, which is too little to notice
  context.drawImage(image, at.x, at.y, at.width + 2 * room, at.height + 2 * room);
  context.filter = 'none';
  context.globalCompositeOperation = 'destination-in';

  for (const [endX, endY, fade] of [[canvas.width, 0, kAcross], [0, canvas.height, kDown]] as [number, number, Fade][]) {
    const gradient = context.createLinearGradient(0, 0, endX, endY);

    fade.forEach(([place, opacity]) => gradient.addColorStop(place, `rgb(0 0 0 / ${opacity})`));
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }

  return canvas;
}

// The hero at their final size, with how near each part of them is
function prepareHero(image: HTMLImageElement, shape: HTMLImageElement, width: number, height: number): DepthPicture {
  const left = Math.round(width * kHeroFrom);
  const canvas = sized(width - left, height);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const at = cover(image.width, image.height, width, height, 0.6, 0.18);
  const read = (from: HTMLImageElement, top: number, tall: number) => {
    context.imageSmoothingQuality = 'high';
    context.drawImage(from, 0, top, from.width, tall, at.x - left, at.y, at.width, at.height);

    return new Uint32Array(context.getImageData(0, 0, canvas.width, height).data.buffer);
  };
  const colours = read(image, 0, image.height);
  const outline = read(shape, 0, shape.height / 2);
  const depth = read(shape, shape.height / 2, shape.height / 2);
  const near = new Uint8Array(colours.length);
  const across = Array.from({ length: canvas.width }, (_, column) => fadeAt(kAcross, (column + left) / width));

  for (let row = 0; row < height; row++) {
    const down = fadeAt(kDown, row / height);

    for (let column = 0; column < canvas.width; column++) {
      const i = row * canvas.width + column;

      near[i] = depth[i] & 0xff;
      // The colours around the hero stay, so that the edges mix with what was there
      colours[i] = (colours[i] & 0xffffff) | (Math.round((outline[i] & 0xff) * across[column] * down) << 24);
    }
  }

  return { width: canvas.width, height, colours, near, edges: edgesOf(colours, canvas.width, height) };
}

// Draws the scene, and keeps it moving while the player looks at it. Gives a way to stop.
export function playScene(canvas: HTMLCanvasElement, boxWidth: number, boxHeight: number, parts: SceneParts): () => void {
  const context = canvas.getContext('2d');
  const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
  const width = Math.round(boxWidth * ratio);
  const height = Math.round(boxHeight * ratio);
  const room = Math.round(kRoom * ratio);
  let back: HTMLCanvasElement | undefined;
  let hero: DepthPicture | undefined;
  let turned: { canvas: HTMLCanvasElement, context: CanvasRenderingContext2D, pixels: ImageData, colours: Uint32Array };
  let isWatched = false;
  let isOnScreen = true;
  let isStopped = false;
  let frame = 0;
  let last = 0;
  let rest = 0;
  let time = 0;
  let pointer = 0;
  let pointerGoal = 0;

  const draw = () => {
    context.clearRect(0, 0, width, height);

    if (back) {
      context.drawImage(back, -room + (Math.sin(time * 0.21) * 4 - pointer * 6) * ratio, -room);
    }

    if (hero) {
      // They look around by themselves, and towards the pointer
      const turning = (0.42 * Math.sin(time * 0.43) + 0.2 * Math.sin(time * 0.171) + 0.75 * pointer) * kTurn * ratio;

      turn(hero, turned.colours, row => {
        const at = 1 - row / height;
        const { x, y, wider } = rowMotion(at, time);

        return { x: (x + pointer * 4 * at) * ratio, y: y * ratio, wider, turned: turning * (0.5 + 0.5 * at) };
      });
      turned.context.putImageData(turned.pixels, 0, 0);
      context.drawImage(turned.canvas, width - hero.width, 0);
    }

    // The theme's accent, from the canvas's text colour
    context.fillStyle = getComputedStyle(canvas).color;

    for (let i = 0; i < kSpecks && back; i++) {
      // Spread by the golden ratio, which looks random and never clumps
      const place = (i * 0.618) % 1;
      const rise = (place * 7 + time * (0.018 + 0.022 * ((i * 0.37) % 1))) % 1;

      context.globalAlpha = 0.7 * Math.sin(Math.PI * rise) * (0.55 + 0.45 * Math.sin(time * 1.7 + i));
      context.beginPath();
      context.arc(
        width * (0.46 + 0.52 * ((i * 0.381 + 0.1) % 1)) + (Math.sin(time * 0.5 + i) * 14 + pointer * (i % 5) * 5) * ratio,
        height * (0.9 - 0.85 * rise), (0.7 + (i % 4) * 0.45) * ratio, 0, 2 * Math.PI
      );
      context.fill();
    }

    context.globalAlpha = 1;
  };
  const step = (now: number) => {
    frame = requestAnimationFrame(step);

    if (now - last < Math.max(kFrame - 4, rest)) {
      return;
    }

    // A pause isn't time that passed
    const passed = Math.min(now - last, 100) / 1000;
    const start = performance.now();

    time += passed;
    last = now;
    pointer += (pointerGoal - pointer) * (1 - Math.exp(-2.2 * passed));
    draw();
    rest = (performance.now() - start) * (1 + kRest);
  };
  const update = () => {
    cancelAnimationFrame(frame);

    if (isWatched && isOnScreen && !isStopped && back) {
      frame = requestAnimationFrame(step);
    }
  };
  const follow = (e: PointerEvent) => { pointerGoal = e.clientX / window.innerWidth * 2 - 1; };
  const screen = new IntersectionObserver(([{ isIntersecting }]) => { isOnScreen = isIntersecting; update(); });
  const forget = onWatched(on => { isWatched = on; update(); });

  canvas.width = width;
  canvas.height = height;
  screen.observe(canvas);
  window.addEventListener('pointermove', follow);
  Promise.all([load(parts.scene), load(parts.behind), load(parts.shape)]).then(([scene, behind, shape]) => {
    if (isStopped || !scene) {
      return;
    }

    back = prepareBack(behind && shape ? behind : scene, width, height, room, parts.isDim);

    if (behind && shape) {
      hero = prepareHero(scene, shape, width, height);

      const own = sized(hero.width, height);
      const ownContext = own.getContext('2d');
      const pixels = ownContext.createImageData(hero.width, height);

      turned = { canvas: own, context: ownContext, pixels, colours: new Uint32Array(pixels.data.buffer) };
    }

    draw();
    update();
  });

  return () => {
    isStopped = true;
    update();
    screen.disconnect();
    forget();
    window.removeEventListener('pointermove', follow);
  };
}
