import type { GuideStep, ImportResult } from './career-import';
import type { MatchRecord } from '../match-log/match-log';

// The desktop and guide windows talk to the background through localStorage: every other
// window hears about a change through its storage event.
export type ImportCommand = 'start' | 'startWithRanks' | 'startHistory' | 'skip' | 'stop' | 'finish';
// Waiting for the game to open or a match to end
export type ImportStatus = 'waiting' | 'running' | 'off';

const kCommand = 'importCommand';
const kStatus = 'importStatus';
const kStep = 'importStep';
const kResult = 'importResult';
const kMatches = 'importMatches';

export function sendImportCommand(command: ImportCommand) {
  // The time makes a repeated command count as a change
  localStorage.setItem(kCommand, `${command} ${Date.now()}`);
}

export const setImportStatus = (status: ImportStatus) => localStorage.setItem(kStatus, status);
export const setGuideStep = (step: GuideStep) => localStorage.setItem(kStep, JSON.stringify(step));
export const setImportResult = (result: ImportResult) =>
  localStorage.setItem(kResult, JSON.stringify(result));
export const setImportMatches = (matches: MatchRecord[]) =>
  localStorage.setItem(kMatches, JSON.stringify(matches));

export const guideStep = () => JSON.parse(localStorage.getItem(kStep)) as GuideStep | null;
export const importStatus = () => localStorage.getItem(kStatus) as ImportStatus | null;

// Forgets what an earlier import read
export function clearImport() {
  [kStep, kResult, kMatches].forEach(key => localStorage.removeItem(key));
}

// Gives the numbers once, so that they aren't offered again later
function take<T>(key: string): T | null {
  const value = JSON.parse(localStorage.getItem(key));

  localStorage.removeItem(key);

  return value;
}

export const takeImportResult = () => take<ImportResult>(kResult);
export const takeImportMatches = () => take<MatchRecord[]>(kMatches);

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
export const onImportMatches = (show: () => void) => listen(kMatches, show);
