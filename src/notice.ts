import { OWWindow } from '@overwolf/overwolf-api-ts';
import { kWindowNames } from './consts';

// menus and score ask the player to stay in the game, done and missed release them
export type Notice = 'menus' | 'score' | 'done' | 'missed';

const kKey = 'notice';
const kReleasedMs = 5000;

const noticeWindow = new OWWindow(kWindowNames.notice);
let hideTimer: number | undefined;

export const currentNotice = () => localStorage.getItem(kKey) as Notice;

export function showNotice(notice: Notice) {
  clearTimeout(hideTimer);
  // The notice window hears about this through its storage event
  localStorage.setItem(kKey, notice);
  noticeWindow.restore();

  if (notice === 'done' || notice === 'missed') {
    hideTimer = window.setTimeout(hideNotice, kReleasedMs);
  }
}

export function hideNotice() {
  clearTimeout(hideTimer);
  noticeWindow.close();
}
