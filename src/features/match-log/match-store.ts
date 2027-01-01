import type { MatchRecord } from './match-log';

const kStore = 'matches';

function request<T>(
  mode: IDBTransactionMode, use: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('pick-advisor', 1);

    open.onupgradeneeded = () => open.result.createObjectStore(kStore, { keyPath: 'startedAt' });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(kStore, mode);
      const done = use(tx.objectStore(kStore));

      tx.oncomplete = () => { db.close(); resolve(done.result); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

// Saving the same match again replaces the earlier copy. Matches stay on this PC.
export async function saveMatch(match: MatchRecord): Promise<void> {
  await request('readwrite', store => store.put(match));
}

// Recorded and imported ones
export async function deleteMatches(): Promise<void> {
  await request('readwrite', store => store.clear());
}

// Oldest first
export function loadMatches(): Promise<MatchRecord[]> {
  return request('readonly', store => store.getAll());
}
