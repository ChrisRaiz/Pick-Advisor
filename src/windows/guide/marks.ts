import { OWGames } from '@overwolf/overwolf-api-ts';
import { numberText } from '../../features/career-import/career-import';
import { guideStep, onGuideStep } from '../../features/career-import/career-state';
import { kCareerList, kStatTable } from '../../features/career-import/career-pages';
import { kReportList } from '../../features/career-import/match-history';
import { placeWindow } from './place';

// Exactly over the game's list, with room below it for the banner
const kLeft = 1270;
const kWidth = 586;
const kBannerHeight = 45;

const banner = document.getElementById('banner');
const marks = document.getElementById('marks');
let scale = 1;
// Nothing yet, and then a page or 'overview'
let shownPage: string;

function part(className: string, text: string) {
  const element = document.createElement('span');

  element.className = className;
  element.textContent = text;

  return element;
}

// Marks each hero in the game's list, and says when to scroll
function show() {
  const { title, rows, isReading, checks, page, statRows } = guideStep();
  const active = checks.find(({ isActive }) => isActive);
  const isBusy = title === 'Hold still';

  // The list of matches has a button there
  banner.hidden = !active || !!page && page !== 'hero';
  const isWrongSeason = title === 'Choose the lower current season' || title === 'Choose this season again';
  const isDone = !isReading && !isWrongSeason;

  banner.textContent = isDone ? (page ? `✓ Page finished. ${title}` : '✓ List finished, no need to scroll')
    : isWrongSeason ? title
      : isBusy ? 'Hold still, reading…' : `${title.startsWith('Scroll down') ? '↓' : '↑'} ${title}`;
  banner.className = isDone ? 'done' : isBusy ? 'busy' : 'go';
  marks.textContent = '';

  if (page) {
    marks.append(...statRows.filter(({ text }) => text).map(({ text, middle, isRead }) => {
      const mark = document.createElement('div');

      mark.className = `${page === 'hero' ? 'stat' : 'match'} ${isRead ? 'done' : ''}`;
      mark.style.top = `${middle * scale}px`;
      // With commas, like the game
      mark.textContent = (isRead ? '✓ ' : '') + text.replace(/\B(?=(\d{3})+$)/g, ',');

      return mark;
    }));

    return;
  }

  marks.append(...rows.map(({ hero, value, top, isRead }) => {
    const mark = document.createElement('div');

    mark.className = isRead ? 'done' : '';
    mark.style.top = `${top * scale}px`;
    mark.append(
      part('hero', `${isRead ? '✓ ' : ''}${hero}${value ? '' : ' and below'}`),
      part('value', isRead && active ? numberText(active.list, value) : 'reading…')
    );

    return mark;
  }));
}

async function update() {
  const { page = 'overview' } = guideStep();

  if (page !== shownPage) {
    shownPage = page;

    const game = await OWGames.getRunningGameInfo();
    const { x, y, width, height } = page === 'hero' ? kStatTable : kReportList;

    scale = page !== 'overview' ? placeWindow(x, y, width, height + kBannerHeight, game)
      : placeWindow(kLeft, kCareerList.y, kWidth, kCareerList.height + kBannerHeight, game);
    document.body.style.setProperty('--scale', String(scale));
  }

  show();
}

update();
onGuideStep(update);
