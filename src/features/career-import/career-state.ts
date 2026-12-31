import type { GuideStep, ImportResult } from './career-import';

// The desktop and guide windows talk to the background through localStorage: every other
// window hears about a change through its storage event.
export type ImportCommand = 'start' | 'startWithRanks' | 'stop' | 'finish';
// Waiting for the game to open or a match to end
export type ImportStatus = 'waiting' | 'running' | 'off';

const kCommand = 'importCommand';
const kStatus = 'importStatus';
const kStep = 'importStep';
const kResult = 'importResult';

export function sendImportCommand(command: ImportCommand) {
  // The time makes a repeated command count as a change
  localStorage.setItem(kCommand, `${command} ${Date.now()}`);
}

export const setImportStatus = (status: ImportStatus) => localStorage.setItem(kStatus, status);
export const setGuideStep = (step: GuideStep) => localStorage.setItem(kStep, JSON.stringify(step));
export const setImportResult = (result: ImportResult) =>
  localStorage.setItem(kResult, JSON.stringify(result));

export const guideStep = () => JSON.parse(localStorage.getItem(kStep)) as GuideStep | null;
export const importStatus = () => localStorage.getItem(kStatus) as ImportStatus | null;

// Forgets what an earlier import read
export function clearImport() {
  localStorage.removeItem(kStep);
  localStorage.removeItem(kResult);
}

// Gives the numbers once, so that they aren't offered again later
export function takeImportResult(): ImportResult | null {
  const result = JSON.parse(localStorage.getItem(kResult));

  localStorage.removeItem(kResult);

  return result;
}

function listen(key: string, onChange: (value: string) => void) {
  window.addEventListener('storage', e => {
    if (e.key === key && e.newValue) {
      onChange(e.newValue);
    }
  });
}

export const onImportCommand = (run: (command: ImportCommand) => void) =>
  listen(kCommand, value => run(value.split(' ')[0] as ImportCommand));
export const onGuideStep = (show: () => void) => listen(kStep, show);
export const onImportStatus = (show: () => void) => listen(kStatus, show);
export const onImportResult = (show: () => void) => listen(kResult, show);
