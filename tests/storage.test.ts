import { afterEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { closeDB, dbDelete, dbGetAll, dbPut } from '../src/storage/db';
import { validateRoute } from '../src/model/route';
import { feingewicht } from './fixtures/feingewicht';

afterEach(() => {
  closeDB();
  // frische, leere Datenbank pro Test
  globalThis.indexedDB = new IDBFactory();
  vi.unstubAllGlobals();
});

describe('storage/db (FR-DATA-01)', () => {
  it('put → getAll → delete Round-Trip', async () => {
    const r = feingewicht();
    await dbPut(r);
    let all = await dbGetAll();
    expect(all).toHaveLength(1);
    expect(all[0]).toEqual(r);
    expect(validateRoute(all[0])).toBe(true);

    await dbDelete(r.id);
    all = await dbGetAll();
    expect(all).toHaveLength(0);
  });

  it('put mit gleicher id überschreibt (keyPath id)', async () => {
    const r = feingewicht();
    await dbPut(r);
    const edited = { ...r, name: 'Feingewicht v2' };
    await dbPut(edited);
    const all = await dbGetAll();
    expect(all).toHaveLength(1);
    expect(all[0]!.name).toBe('Feingewicht v2');
  });
});

describe('blockierter Storage (NFR-06)', () => {
  it('fehlendes indexedDB ⇒ saubere Rejection, kein Absturz', async () => {
    closeDB();
    vi.stubGlobal('indexedDB', undefined);
    await expect(dbPut(feingewicht())).rejects.toThrow('IndexedDB nicht verfügbar');
    await expect(dbGetAll()).rejects.toThrow();
  });

  it('open() wirft synchron (Sandbox) ⇒ Rejection statt Exception', async () => {
    closeDB();
    vi.stubGlobal('indexedDB', {
      open() {
        throw new Error('SecurityError: storage blocked');
      },
    });
    await expect(dbGetAll()).rejects.toThrow('storage blocked');
  });
});
