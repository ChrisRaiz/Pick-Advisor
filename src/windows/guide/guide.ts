import { OWGames } from '@overwolf/overwolf-api-ts';
import { guideStep, onGuideStep, sendImportCommand } from '../../features/career-import/career-state';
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
  byId('checks').textContent = '';
  // The box is smaller over the Statistics page
  const checks = step.checks.filter(({ list }) => list === 'Hero pages' || !step.isHeroPage);

  byId('checks').append(...checks.map(({ name, heroes, done, isActive, total }) => {
    const item = document.createElement('li');
    const status = document.createElement('span');

    item.className = done ? 'done' : isActive ? 'active' : '';
    status.textContent = total ? `${done ? '✓ ' : ''}${heroes} of ${total}` : done ? `✓ ${heroes} heroes` : isActive ? `Reading: ${heroes}` : heroes ? `${heroes} so far` : '';
    item.append(name, status);

    return item;
  }));
}

// On the Overview page the title stays in the empty strip above the Time Played column. Opened, the rest
// covers that column, which isn't read. On the Statistics page the box covers the player's banner.
// The choice to hide it is kept for the next import.
async function place() {
  const isHidden = localStorage.getItem(kHidden) === 'true';

  byId('guide').className = isHidden ? 'collapsed' : '';
  byId('details').hidden = isHidden;
  byId('toggle').textContent = isHidden ? 'Show' : 'Hide';
  byId('toggle').setAttribute('aria-expanded', String(!isHidden));

  const game = await OWGames.getRunningGameInfo();

  if (guideStep().isHeroPage) {
    placeWindow(1390, 84, 470, isHidden ? 48 : 254, game);
  } else {
    placeWindow(36, 300, 340, isHidden ? 48 : 440, game);
  }
}

byId('finish').addEventListener('click', () => sendImportCommand('finish'));
byId('stop').addEventListener('click', () => sendImportCommand('stop'));
byId('toggle').addEventListener('click', () => {
  localStorage.setItem(kHidden, String(byId('toggle').textContent === 'Hide'));
  place();
});
show();
place();

let wasHeroPage = guideStep().isHeroPage;

onGuideStep(() => {
  const { isHeroPage } = guideStep();

  show();

  if (isHeroPage !== wasHeroPage) {
    wasHeroPage = isHeroPage;
    place();
  }
});
