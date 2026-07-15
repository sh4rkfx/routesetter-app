// IndexedDB-Wrapper (FR-DATA-01, SPEC §14.3): Store "routes", keyPath "id".
// Blockierter Storage (Sandbox/Private Mode) führt zu einer sauberen
// Rejection — die UI fängt sie und zeigt Meldung + Export-Fallback (NFR-06).
import type { Route } from '../model/route';

const DB_NAME = 'setline';
const DB_VERSION = 1;
const STORE = 'routes';

let db: IDBDatabase | null = null;

function openDB(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    if (typeof indexedDB === 'undefined') {
      rej(new Error('IndexedDB nicht verfügbar'));
      return;
    }
    let rq: IDBOpenDBRequest;
    try {
      rq = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (err) {
      rej(err instanceof Error ? err : new Error(String(err)));
      return;
    }
    rq.onupgradeneeded = () => {
      const d = rq.result;
      if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: 'id' });
    };
    rq.onsuccess = () => {
      db = rq.result;
      res(db);
    };
    rq.onerror = () => rej(rq.error ?? new Error('IndexedDB konnte nicht geöffnet werden'));
  });
}

async function ensureDB(): Promise<IDBDatabase> {
  return db ?? openDB();
}

export async function dbPut(route: Route): Promise<void> {
  const d = await ensureDB();
  return new Promise((res, rej) => {
    const tx = d.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(route);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error ?? new Error('Speichern fehlgeschlagen'));
  });
}

export async function dbGetAll(): Promise<Route[]> {
  const d = await ensureDB();
  return new Promise((res, rej) => {
    const tx = d.transaction(STORE, 'readonly');
    const rq = tx.objectStore(STORE).getAll();
    rq.onsuccess = () => res(rq.result as Route[]);
    rq.onerror = () => rej(rq.error ?? new Error('Laden fehlgeschlagen'));
  });
}

export async function dbDelete(id: string): Promise<void> {
  const d = await ensureDB();
  return new Promise((res, rej) => {
    const tx = d.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error ?? new Error('Löschen fehlgeschlagen'));
  });
}

/** Verbindung schließen und Cache leeren (für Tests). */
export function closeDB(): void {
  db?.close();
  db = null;
}
