import { OWGames } from '@overwolf/overwolf-api-ts';
import { guideStep, onGuideStep, sendImportCommand } from '../../features/career-import/career-state';
import { area } from '../../lib/picture';
import { placeWindow } from './place';

const kHidden = 'guideHidden';
const byId = (id: string) => document.getElementById(id);

function show() {
  const step = guideStep();

  // Rewriting the same text would make screen readers repeat it
  if (byId('title').textContent !== step.title) {
    byId('title').textContent = step.title;
  }

  byId('text').textContent = step.text;
  byId('finish').hidden = !step.canFinish;
  byId('skip').hidden = !step.skip;
  byId('skip').textContent = `Skip ${step.skip}`;
  byId('checks').textContent = '';
  // The box is smaller over the Statistics page
  const checks = step.page === 'personal' ? [] : step.checks.filter(({ list }) => list === 'Hero pages' || step.page !== 'hero');

  byId('checks').hidden = !checks.length;

  byId('checks').append(...checks.map(({ name, list, heroes, done, isActive, total }) => {
    const item = document.createElement('li');
    const status = document.createElement('span');

    item.className = done ? 'done' : isActive ? 'active' : '';
    status.textContent = total ? `${done ? '✓ ' : ''}${heroes} of ${total}` : list === 'Matches' ? `${heroes} read` : done ? `✓ ${heroes} heroes` : isActive ? `Reading: ${heroes}` : heroes ? `${heroes} so far` : '';
    item.append(name, status);

    return item;
  }));
}

// On the Overview page the title stays in the empty strip above the Time Played column. Opened, the rest
// covers that column, which isn't read. On the Statistics page the box covers the player's banner. Beside
// the list of matches it's below the buttons, in a report over the picture of the map, and in Personal below the
// stats, which are read.
const kPlaces = {
  overview: area(36, 300, 340, 440), hero: area(1390, 84, 470, 254), history: area(50, 560, 360, 400), report: area(1330, 250, 470, 330),
  personal: area(395, 924, 760, 152)
};

// The choice to hide it is kept for the next import
async function place() {
  const isHidden = localStorage.getItem(kHidden) === 'true';

  byId('guide').className = isHidden ? 'collapsed' : '';
  byId('details').hidden = isHidden;
  byId('toggle').textContent = isHidden ? 'Show' : 'Hide';
  byId('toggle').setAttribute('aria-expanded', String(!isHidden));

  const game = await OWGames.getRunningGameInfo();

  const { x, y, width, height } = kPlaces[guideStep().page || 'overview'];

  placeWindow(x, y, width, isHidden ? 48 : height, game);
}

byId('finish').addEventListener('click', () => sendImportCommand('finish'));
byId('skip').addEventListener('click', () => sendImportCommand('skip'));
byId('stop').addEventListener('click', () => sendImportCommand('stop'));
byId('toggle').addEventListener('click', () => {
  localStorage.setItem(kHidden, String(byId('toggle').textContent === 'Hide'));
  place();
});
show();
place();

let shownPage = guideStep().page;

onGuideStep(() => {
  const { page } = guideStep();

  show();

  if (page !== shownPage) {
    shownPage = page;
    place();
  }
});
