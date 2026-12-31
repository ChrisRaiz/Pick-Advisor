import { OWGames } from '@overwolf/overwolf-api-ts';
import { guideStep, onGuideStep } from '../../features/career-import/career-state';
import { kHeight, kWidth } from '../../features/career-import/career-pages';
import { placeWindow } from './place';

const kGap = 8;
// Keeps the whole outline on the screen
const kMargin = 2;
const kLabelHeight = 36;
const kWindowWidth = 360;
const kWindowHeight = 130;

const ring = document.getElementById('ring');
const label = document.getElementById('label');
let shown = '';

// Moves this window over the place to click. Clicks go through it to the game.
async function show() {
  const { target, title, isOption } = guideStep();
  const text = JSON.stringify([title, target]);

  if (text === shown) {
    return;
  }

  shown = text;
  ring.hidden = !target;
  // It would cover the option above
  label.hidden = !target || isOption;
  label.textContent = `Click here: ${title}`;

  if (!target) {
    return;
  }

  const gap = isOption ? 0 : kGap;
  const { logicalWidth, logicalHeight } = await OWGames.getRunningGameInfo();
  const scale = logicalHeight / kHeight;
  const x = (logicalWidth - kWidth * scale) / 2 + target.x * scale - gap;
  const y = Math.max(kMargin, target.y * scale - gap);
  // No room above it at the top of the screen
  const isBelow = y < kLabelHeight;
  const height = (target.y + target.height) * scale + gap - y;

  overwolf.windows.getCurrentWindow(({ window: { id, width } }) => {
    const left = Math.max(0, Math.min(x, logicalWidth - width));
    const top = Math.max(0, isBelow ? y : y - kLabelHeight);

    ring.style.left = `${x - left}px`;
    label.style.left = `${Math.min(x - left, width - label.offsetWidth)}px`;
    ring.style.top = `${y - top}px`;
    ring.style.width = `${target.width * scale + 2 * gap}px`;
    ring.style.height = `${height}px`;
    label.style.top = isBelow ? `${y - top + height + 6}px` : '0';
    overwolf.windows.changePosition(id, Math.round(left), Math.round(top));
  });
}

async function start() {
  const { logicalWidth, logicalHeight } = await OWGames.getRunningGameInfo();

  overwolf.windows.getCurrentWindow(({ window: { id } }) => overwolf.windows.changeSize({
    window_id: id, width: Math.ceil(kWindowWidth * logicalHeight / kHeight), height: kWindowHeight, auto_dpi_resize: false
  }, () => {
    show();
    onGuideStep(show);
  }));
}

start();
