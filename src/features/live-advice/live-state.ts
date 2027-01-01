import type { LiveMatch } from './live-match';

// The background tells the other windows through localStorage, which reports a change to every other window
const kKey = 'liveMatch';

export function setLive(live: LiveMatch) {
  const text = JSON.stringify(live);

  // The game sends several updates a second, and most change nothing here
  if (text !== localStorage.getItem(kKey)) {
    localStorage.setItem(kKey, text);
  }
}

export const liveNow = (): LiveMatch | null => JSON.parse(localStorage.getItem(kKey));

// Gives a way to stop
export function onLive(show: () => void): () => void {
  const check = (e: StorageEvent) => { if (e.key === kKey) show(); };

  window.addEventListener('storage', check);

  return () => window.removeEventListener('storage', check);
}
