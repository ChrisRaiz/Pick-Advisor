import { GuideStep, numberText } from "../../features/career-import/career-import";
import {
  guideStep, importStatus, onGuideStep, onImportResult, onImportStatus, sendImportCommand, takeImportResult
} from "../../features/career-import/career-state";
import { checkImport, showSetup } from "./setup";

const byId = (id: string) => document.getElementById(id);

const kWaiting = 'Open Overwatch and stay in the main menu. The guide continues by itself after a match.';

function cell(tag: string, text: string) {
  const element = document.createElement(tag);

  element.textContent = text;

  return element;
}

// Follows the guide in the game, with room for every number
function showLive() {
  const isRunning = importStatus() === 'running';
  const step = guideStep();
  const all: GuideStep['checks'] = step && step.checks || [];
  // The hero pages have their own numbers, so they get no column
  const checks = all.filter(({ total }) => !total);

  byId('liveTitle').textContent = isRunning && step ? step.title : 'Waiting for Overwatch';
  byId('liveText').textContent = isRunning && step ? step.text : kWaiting;
  byId('liveScreen').textContent = !isRunning || !step ? '' : step.screen
    ? `The app sees: ${step.screen}.` : `The app doesn't see the Overview or Statistics page of your Career Profile.`;
  byId('liveChecks').textContent = '';
  byId('liveChecks').append(...all.map(({ name, heroes, done, isActive, total }) => {
    const item = cell('li', name);

    item.className = done ? 'done' : isActive ? 'active' : '';
    item.append(cell('span', total ? `${done ? '✓ ' : ''}${heroes} of ${total}` : done
      ? `✓ Finished, ${heroes} heroes` : isActive ? `Reading, ${heroes} so far`
        : heroes ? `Unfinished, ${heroes} so far` : 'Not started'));

    return item;
  }));

  const heroes = Array.from(new Set(([] as string[]).concat(
    ...checks.map(({ values }) => values.map(([hero]) => hero))
  )));
  const row = (tag: string, texts: string[]) => {
    const element = document.createElement('tr');

    element.append(...texts.map(text => cell(tag, text)));

    return element;
  };

  byId('liveEmpty').hidden = heroes.length > 0;
  byId('liveNumbers').textContent = '';

  if (heroes.length) {
    byId('liveNumbers').append(
      row('th', ['Hero', ...checks.map(({ name }) => name)]),
      ...heroes.map(hero => row('td', [hero, ...checks.map(({ list, values, done }) => {
        const found = values.find(([name]) => name === hero);

        return found ? numberText(list, found[1]) : done ? '0' : '';
      })]))
    );
  }
}

function showStatus() {
  const status = importStatus() || 'off';

  byId('importIntro').hidden = status !== 'off';
  byId('live').hidden = status === 'off';
  showLive();
  byId('startImport').hidden = status !== 'off';
  byId('closeImport').textContent = status === 'off' ? 'Not now' : 'Stop import';
}

function check() {
  const result = takeImportResult();

  if (result) {
    checkImport(result);
  }
}

export function startImport() {
  byId('openImport').addEventListener('click', () => {
    byId('home').hidden = true;
    byId('import').hidden = false;
    byId('importTitle').focus();
  });
  byId('startImport').addEventListener('click', () => {
    const answer = document.querySelector<HTMLInputElement>('[name=wantsRanks]:checked');

    byId('askError').textContent = answer ? '' : 'Please answer this first.';

    if (answer) {
      sendImportCommand(answer.value === 'yes' ? 'startWithRanks' : 'start');
    } else {
      document.querySelector<HTMLInputElement>('[name=wantsRanks]').focus();
    }
  });
  byId('typeInstead').addEventListener('click', () => sendImportCommand('stop'));
  byId('closeImport').addEventListener('click', () => {
    sendImportCommand('stop');
    showSetup(false);
  });

  onImportStatus(showStatus);
  onGuideStep(showLive);
  onImportResult(check);
  showStatus();
  // The import can finish while this window is closed
  check();
}
