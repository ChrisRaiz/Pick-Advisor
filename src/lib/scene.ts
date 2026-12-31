import { onWatched } from './animate';
import { cover, rowMotion } from './scene-motion';

const kFrame = 1000 / 24;
// Rows of a hero that move together
const kRow = 4;
// Room at the edges, so that moving shows no gap
const kRoom = 14;
const kSpecks = 22;
// Every hero stands to the right of this, as a part of the width. Drawing the empty part would take time as well.
const kHeroFrom = 0.24;

export interface SceneParts {
  scene: string;
  hero?: string;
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

// The picture at its final size, clear on the left where the text is and at the other edges. Done once, since doing
// it for every frame would be slow without a graphics card.
function prepare(image: HTMLImageElement, width: number, height: number, ratio: number, isDim: boolean): HTMLCanvasElement {
  const canvas = document.createElement('canvas');

  canvas.width = (width + 2 * kRoom) * ratio;
  canvas.height = (height + 2 * kRoom) * ratio;

  const context = canvas.getContext('2d');
  const at = cover(image.width, image.height, canvas.width, canvas.height, 0.6, 0.18);

  context.imageSmoothingQuality = 'high';
  context.filter = isDim ? 'brightness(.55) saturate(.8)' : 'none';
  context.drawImage(image, at.x, at.y, at.width, at.height);
  context.filter = 'none';
  context.globalCompositeOperation = 'destination-in';

  for (const [endX, endY, stops] of [
    [canvas.width, 0, [[0.04, 0], [0.32, 0.33], [0.64, 1], [0.92, 1], [0.99, 0]]],
    [0, canvas.height, [[0.38, 1], [0.66, 0.53], [0.96, 0]]]
  ] as [number, number, [number, number][]][]) {
    const fade = context.createLinearGradient(0, 0, endX, endY);

    stops.forEach(([place, opacity]) => fade.addColorStop(place, `rgb(0 0 0 / ${opacity})`));
    context.fillStyle = fade;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }

  return canvas;
}

// Draws the scene, and keeps it moving while the player looks at it. Gives a way to stop.
export function playScene(canvas: HTMLCanvasElement, width: number, height: number, { scene, hero, isDim }: SceneParts): () => void {
  const context = canvas.getContext('2d');
  const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
  let back: HTMLCanvasElement | undefined;
  let front: HTMLCanvasElement | undefined;
  let isWatched = false;
  let isOnScreen = true;
  let isStopped = false;
  let frame = 0;
  let last = 0;
  let time = 0;
  let pointer = 0;
  let pointerGoal = 0;

  const draw = () => {
    context.clearRect(0, 0, canvas.width, canvas.height);

    if (back) {
      context.drawImage(back, (-kRoom - pointer * 5 + Math.sin(time * 0.21) * 4) * ratio, -kRoom * ratio);
    }

    if (front) {
      const row = Math.round(kRow * ratio);
      const left = Math.round(front.width * kHeroFrom);
      const heroWidth = front.width - left;

      for (let top = 0; top < canvas.height; top += row) {
        const { x, y, wider } = rowMotion(1 - top / canvas.height, time, pointer);

        context.drawImage(
          front, left, top + (kRoom + y) * ratio, heroWidth, row,
          left + (x - kRoom) * ratio - heroWidth * wider / 2, top, heroWidth * (1 + wider), row
        );
      }
    }

    context.fillStyle = '#ffd9a0';

    for (let i = 0; i < kSpecks && (back || front); i++) {
      // Spread by the golden ratio, which looks random and never clumps
      const place = (i * 0.618) % 1;
      const rise = (place * 7 + time * (0.018 + 0.022 * ((i * 0.37) % 1))) % 1;
      const size = (0.7 + (i % 4) * 0.45) * ratio;

      context.globalAlpha = 0.7 * Math.sin(Math.PI * rise) * (0.55 + 0.45 * Math.sin(time * 1.7 + i));
      context.beginPath();
      context.arc(
        canvas.width * (0.46 + 0.52 * ((i * 0.381 + 0.1) % 1)) + (Math.sin(time * 0.5 + i) * 14 + pointer * (i % 5) * 5) * ratio,
        canvas.height * (0.9 - 0.85 * rise), size, 0, 2 * Math.PI
      );
      context.fill();
    }

    context.globalAlpha = 1;
  };
  const step = (now: number) => {
    frame = requestAnimationFrame(step);

    if (now - last < kFrame - 4) {
      return;
    }

    // A pause isn't time that passed
    time += Math.min(now - last, 100) / 1000;
    last = now;
    pointer += (pointerGoal - pointer) * 0.08;
    draw();
  };
  const update = () => {
    cancelAnimationFrame(frame);

    if (isWatched && isOnScreen && !isStopped && (back || front)) {
      frame = requestAnimationFrame(step);
    }
  };
  const follow = (e: PointerEvent) => { pointerGoal = e.clientX / window.innerWidth * 2 - 1; };
  const screen = new IntersectionObserver(([{ isIntersecting }]) => { isOnScreen = isIntersecting; update(); });
  const forget = onWatched(on => { isWatched = on; update(); });

  canvas.width = width * ratio;
  canvas.height = height * ratio;
  screen.observe(canvas);
  window.addEventListener('pointermove', follow);
  Promise.all([load(scene), load(hero)]).then(([sceneImage, heroImage]) => {
    if (!isStopped) {
      back = sceneImage && prepare(sceneImage, width, height, ratio, isDim);
      front = heroImage && prepare(heroImage, width, height, ratio, isDim);
      draw();
      update();
    }
  });

  return () => {
    isStopped = true;
    update();
    screen.disconnect();
    forget();
    window.removeEventListener('pointermove', follow);
  };
}
