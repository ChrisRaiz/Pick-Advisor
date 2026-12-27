import { MatchRecord } from './match-log';

const kStore = 'matches';

// Saving the same match again replaces the earlier copy. Matches stay on this PC.
export function saveMatch(match: MatchRecord): Promise<void> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('pick-advisor', 1);

    open.onupgradeneeded = () => open.result.createObjectStore(kStore, { keyPath: 'startedAt' });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(kStore, 'readwrite');

      tx.objectStore(kStore).put(match);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}
