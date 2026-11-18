import { afterEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import {
  closeDB,
  dbDelete,
  dbGetAll,
  dbPut,
  draftClear,
  draftGet,
  draftPut,
  loadLibrary,
  simulateConnectionLossForTests,
  storageErrorMessage,
} from '../src/storage/db';
import type { Route } from '../src/model/route';
import { feingewicht } from './fixtures/feingewicht';

afterEach(() => {
  closeDB();
  // frische, leere Datenbank pro Test
  globalThis.indexedDB = new IDBFactory();
  vi.unstubAllGlobals();
});

/** Legt eine Datenbank im alten Schema v1 (nur "routes") mit Datensätzen an. */
function seedV1(records: unknown[]): Promise<void> {
  return new Promise((res, rej) => {
    const rq = indexedDB.open('setline', 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore('routes', { keyPath: 'id' });
    rq.onerror = () => rej(rq.error);
    rq.onsuccess = () => {
      const d = rq.result;
      const tx = d.transaction('routes', 'readwrite');
      records.forEach((r) => tx.objectStore('routes').put(r));
      tx.oncomplete = () => {
        d.close();
        res();
      };
    };
  });
}

describe('storage/db (FR-DATA-01)', () => {
  it('put → loadLibrary → delete Round-Trip', async () => {
    const r = feingewicht();
    await dbPut(r);
    let lib = await loadLibrary();
    expect(lib.routes).toEqual([r]);
    expect(lib.broken).toEqual([]);
    await dbDelete(r.id);
    lib = await loadLibrary();
    expect(lib.routes).toHaveLength(0);
  });

  it('put mit gleicher id überschreibt (keyPath id)', async () => {
    const r = feingewicht();
    await dbPut(r);
    await dbPut({ ...r, name: 'Feingewicht v2' });
    const all = (await dbGetAll()) as Route[];
    expect(all).toHaveLength(1);
    expect(all[0]!.name).toBe('Feingewicht v2');
  });

  it('sortiert nach updated, neueste zuerst', async () => {
    const a = { ...feingewicht(), id: 'a', updated: 1 };
    const b = { ...feingewicht(), id: 'b', updated: 3 };
    const c = { ...feingewicht(), id: 'c', updated: 2 };
    for (const r of [a, b, c]) await dbPut(r);
    expect((await loadLibrary()).routes.map((r) => r.id)).toEqual(['b', 'c', 'a']);
  });
});

describe('Migration Schema v1 → v2 (SPEC §18.8)', () => {
  it('bestehende Routen überleben das Upgrade, drafts-Store kommt dazu', async () => {
    const r = feingewicht();
    await seedV1([r]);
    const lib = await loadLibrary(); // öffnet mit v2 ⇒ onupgradeneeded
    expect(lib.routes).toEqual([r]);
    await draftPut(r); // neuer Store nutzbar
    expect((await draftGet())?.route).toEqual(r);
  });
});

describe('beschädigte Datensätze', () => {
  it('ein kaputter Eintrag legt die Bibliothek nicht mehr lahm', async () => {
    const ok = feingewicht();
    await seedV1([ok, { id: 'kaputt', name: 'Altlast', holds: 'nicht-ein-array' }]);
    const lib = await loadLibrary();
    expect(lib.routes.map((r) => r.id)).toEqual([ok.id]);
    expect(lib.broken).toHaveLength(1);
    expect(lib.broken[0]).toMatchObject({ id: 'kaputt', name: 'Altlast' });
    expect(lib.broken[0]!.reason).toContain('holds');
  });

  it('XSS-Versuch im Foto-Feld wird als beschädigt aussortiert', async () => {
    await seedV1([{ ...feingewicht(), id: 'x', image: 'x" onerror="alert(1)' }]);
    const lib = await loadLibrary();
    expect(lib.routes).toHaveLength(0);
    expect(lib.broken[0]!.reason).toContain('image');
  });
});

describe('Robustheit (NFR-06)', () => {
  it('verlorene Verbindung (iOS nach Hintergrund) ⇒ automatisch neu verbinden', async () => {
    const r = feingewicht();
    await dbPut(r);
    simulateConnectionLossForTests();
    await expect(dbPut({ ...r, name: 'nach Reconnect' })).resolves.toBeUndefined();
    expect(((await dbGetAll()) as Route[])[0]!.name).toBe('nach Reconnect');
  });

  it('nicht speicherbarer Wert ⇒ Rejection statt ewig hängendem Promise', async () => {
    const bad = { ...feingewicht(), fn: () => 1 } as unknown as Route;
    await expect(dbPut(bad)).rejects.toThrow();
  });

  it('fehlendes indexedDB ⇒ saubere Rejection, kein Absturz', async () => {
    vi.stubGlobal('indexedDB', undefined);
    await expect(dbPut(feingewicht())).rejects.toThrow('IndexedDB nicht verfügbar');
    await expect(loadLibrary()).rejects.toThrow();
  });

  it('open() wirft synchron (Sandbox) ⇒ Rejection statt Exception', async () => {
    vi.stubGlobal('indexedDB', {
      open() {
        throw new Error('SecurityError: storage blocked');
      },
    });
    await expect(dbGetAll()).rejects.toThrow('storage blocked');
  });

  it('verständliche Meldungen: Speicher voll vs. blockiert', () => {
    const quota = new Error('x');
    quota.name = 'QuotaExceededError';
    expect(storageErrorMessage(quota)).toContain('Gerätespeicher voll');
    expect(storageErrorMessage(new Error('blocked'))).toContain('Sandbox');
  });
});

describe('Entwurfs-Sicherung', () => {
  it('put / get / clear', async () => {
    expect(await draftGet()).toBeNull();
    const r = feingewicht();
    await draftPut(r);
    const d = await draftGet();
    expect(d?.route).toEqual(r);
    expect(d?.savedAt).toBeGreaterThan(0);
    await draftClear();
    expect(await draftGet()).toBeNull();
  });

  it('ungültiger Entwurf ⇒ null statt kaputtem Editor', async () => {
    await draftPut({ id: 'x' } as unknown as Route);
    expect(await draftGet()).toBeNull();
  });
});
