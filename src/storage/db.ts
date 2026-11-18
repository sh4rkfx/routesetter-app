// IndexedDB-Wrapper (FR-DATA-01, SPEC §14.3).
// Schema v1: Store "routes" (keyPath "id")            — Prototyp/M0
// Schema v2: + Store "drafts" (keyPath "key")          — Entwurfs-Sicherung
// Migration v1→v2 ist rein additiv; gespeicherte Routen bleiben unberührt.
//
// Robustheit (NFR-06):
// - Jede Operation läuft über run(): Erfolg erst bei tx.complete, Fehler
//   über error UND abort (QuotaExceeded meldet sich nur per abort — ohne
//   Handler hing das Speichern-Promise bisher für immer).
// - Verlorene Verbindung (iOS Safari nach Hintergrund: "Connection to
//   Indexed Database server lost", InvalidStateError) ⇒ einmal neu öffnen
//   und wiederholen. Alle Operationen sind idempotent (put/delete per Key).
// - Blockierter Storage (Sandbox/Private Mode) ⇒ saubere Rejection.
import type { Route } from '../model/route';
import { migrate } from '../model/route';

const DB_NAME = 'setline';
const DB_VERSION = 2;
const ROUTES = 'routes';
const DRAFTS = 'drafts';
const DRAFT_KEY = 'current';

let db: IDBDatabase | null = null;
let opening: Promise<IDBDatabase> | null = null;

function toError(err: unknown, fallback = 'Speicherfehler'): Error {
  if (err instanceof Error) return err;
  if (err && typeof err === 'object' && 'name' in err) {
    const e = new Error(String((err as { message?: unknown }).message ?? fallback));
    e.name = String((err as { name: unknown }).name);
    return e;
  }
  return new Error(fallback);
}

function isConnectionLost(err: unknown): boolean {
  const e = toError(err);
  return e.name === 'InvalidStateError' || /connection.*(lost|clos)/i.test(e.message);
}

/** Nutzerverständliche Meldung für Speicherfehler (Toast). */
export function storageErrorMessage(err: unknown): string {
  const e = toError(err);
  if (e.name === 'QuotaExceededError' || /quota/i.test(e.message))
    return 'Gerätespeicher voll — ältere Routen löschen oder als JSON sichern.';
  return 'Speichern nicht möglich (Sandbox/Privatmodus?). Als Bild oder JSON exportieren.';
}

function openDB(): Promise<IDBDatabase> {
  if (db) return Promise.resolve(db);
  if (opening) return opening;
  opening = new Promise<IDBDatabase>((res, rej) => {
    if (typeof indexedDB === 'undefined' || !indexedDB) {
      rej(new Error('IndexedDB nicht verfügbar'));
      return;
    }
    let rq: IDBOpenDBRequest;
    try {
      rq = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (err) {
      rej(toError(err));
      return;
    }
    rq.onupgradeneeded = () => {
      const d = rq.result;
      if (!d.objectStoreNames.contains(ROUTES)) d.createObjectStore(ROUTES, { keyPath: 'id' });
      if (!d.objectStoreNames.contains(DRAFTS)) d.createObjectStore(DRAFTS, { keyPath: 'key' });
    };
    rq.onsuccess = () => {
      const d = rq.result;
      // Neuere App-Version in anderem Tab will upgraden ⇒ Platz machen
      d.onversionchange = () => {
        d.close();
        if (db === d) db = null;
      };
      d.onclose = () => {
        if (db === d) db = null;
      };
      db = d;
      res(d);
    };
    rq.onerror = () => rej(toError(rq.error, 'IndexedDB konnte nicht geöffnet werden'));
  }).finally(() => {
    opening = null;
  });
  return opening;
}

/**
 * Führt eine Transaktion aus; liefert das Ergebnis des (optionalen)
 * Requests erst nach tx.complete (dauerhaft geschrieben).
 */
async function run<T>(
  store: string,
  mode: IDBTransactionMode,
  body: (s: IDBObjectStore) => IDBRequest<T> | void,
  retry = true,
): Promise<T> {
  const d = await openDB();
  try {
    return await new Promise<T>((res, rej) => {
      const tx = d.transaction(store, mode);
      let result: T;
      const rq = body(tx.objectStore(store));
      if (rq) rq.onsuccess = () => (result = rq.result);
      tx.oncomplete = () => res(result);
      tx.onerror = () => rej(toError(tx.error ?? rq?.error, 'Transaktion fehlgeschlagen'));
      tx.onabort = () => rej(toError(tx.error, 'Transaktion abgebrochen'));
    });
  } catch (err) {
    if (retry && isConnectionLost(err)) {
      if (db === d) db = null;
      return run(store, mode, body, false);
    }
    throw toError(err);
  }
}

/* ---------- Routen ---------- */

export function dbPut(route: Route): Promise<void> {
  return run(ROUTES, 'readwrite', (s) => void s.put(route));
}

/** Rohdaten aller Datensätze (unvalidiert). */
export function dbGetAll(): Promise<unknown[]> {
  return run(ROUTES, 'readonly', (s) => s.getAll());
}

export function dbDelete(id: string): Promise<void> {
  return run(ROUTES, 'readwrite', (s) => void s.delete(id));
}

export interface BrokenRecord {
  id: string;
  name: string;
  reason: string;
}

/**
 * Alle Routen, validiert + migriert (SPEC §18.8). Ein beschädigter Datensatz
 * legt nicht mehr die ganze Bibliothek lahm, sondern landet in `broken`.
 */
export async function loadLibrary(): Promise<{ routes: Route[]; broken: BrokenRecord[] }> {
  const routes: Route[] = [];
  const broken: BrokenRecord[] = [];
  for (const raw of await dbGetAll()) {
    try {
      routes.push(migrate(raw));
    } catch (err) {
      const rec = (raw ?? {}) as { id?: unknown; name?: unknown };
      broken.push({
        id: typeof rec.id === 'string' ? rec.id : '',
        name: typeof rec.name === 'string' && rec.name ? rec.name : 'Unbenannt',
        reason: toError(err).message,
      });
    }
  }
  routes.sort((a, b) => b.updated - a.updated);
  return { routes, broken };
}

/* ---------- Entwurfs-Sicherung ---------- */

interface DraftRecord {
  key: string;
  route: Route;
  savedAt: number;
}

export function draftPut(route: Route): Promise<void> {
  const rec: DraftRecord = { key: DRAFT_KEY, route, savedAt: Date.now() };
  return run(DRAFTS, 'readwrite', (s) => void s.put(rec));
}

/** Letzter Entwurf, oder null (auch bei ungültigem Entwurf). */
export async function draftGet(): Promise<{ route: Route; savedAt: number } | null> {
  const rec = (await run(DRAFTS, 'readonly', (s) => s.get(DRAFT_KEY))) as DraftRecord | undefined;
  if (!rec) return null;
  try {
    return { route: migrate(rec.route), savedAt: rec.savedAt };
  } catch {
    return null;
  }
}

export function draftClear(): Promise<void> {
  return run(DRAFTS, 'readwrite', (s) => void s.delete(DRAFT_KEY));
}

/* ---------- Test-Hilfen ---------- */

/** Verbindung schließen und Cache leeren. */
export function closeDB(): void {
  db?.close();
  db = null;
}

/** Simuliert iOS' "Connection lost": Verbindung zu, Referenz bleibt gecacht. */
export function simulateConnectionLossForTests(): void {
  if (!db) return;
  const d = db;
  d.onclose = null;
  d.close();
}
