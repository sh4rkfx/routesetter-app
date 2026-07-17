import { afterEach, describe, expect, it, vi } from 'vitest';
import { download, shareOrDownload } from '../src/util/download';
import { ensurePersistentStorage, resetPersistRequestForTests } from '../src/storage/persist';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  resetPersistRequestForTests();
});

const blob = () => new Blob(['x'], { type: 'text/plain' });

function stubTouch(coarse: boolean): void {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: coarse && q.includes('coarse') }));
}

describe('shareOrDownload (M5)', () => {
  it('ohne Web Share API: Download wie bisher', async () => {
    stubTouch(true);
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    expect(await shareOrDownload(blob(), 'a.txt')).toBe('downloaded');
    expect(click).toHaveBeenCalledOnce();
  });

  it('Touch + canShare: teilt über navigator.share', async () => {
    stubTouch(true);
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, canShare: () => true, share });
    expect(await shareOrDownload(blob(), 'topo.png', 'Feingewicht')).toBe('shared');
    const arg = share.mock.calls[0]![0] as { files: File[]; title: string };
    expect(arg.title).toBe('Feingewicht');
    expect(arg.files[0]!.name).toBe('topo.png');
  });

  it('Desktop (pointer: fine): Download trotz vorhandener Share-API', async () => {
    stubTouch(false);
    const share = vi.fn();
    vi.stubGlobal('navigator', { ...navigator, canShare: () => true, share });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    expect(await shareOrDownload(blob(), 'a.txt')).toBe('downloaded');
    expect(share).not.toHaveBeenCalled();
    expect(click).toHaveBeenCalledOnce();
  });

  it('Abbruch im Share-Sheet: kein Download-Fallback, kein Fehler', async () => {
    stubTouch(true);
    const abort = new Error('abgebrochen');
    abort.name = 'AbortError';
    vi.stubGlobal('navigator', {
      ...navigator,
      canShare: () => true,
      share: vi.fn().mockRejectedValue(abort),
    });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    expect(await shareOrDownload(blob(), 'a.txt')).toBe('cancelled');
    expect(click).not.toHaveBeenCalled();
  });

  it('Share-Fehler (kein Abbruch): Download-Fallback', async () => {
    stubTouch(true);
    vi.stubGlobal('navigator', {
      ...navigator,
      canShare: () => true,
      share: vi.fn().mockRejectedValue(new Error('NotAllowed')),
    });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    expect(await shareOrDownload(blob(), 'a.txt')).toBe('downloaded');
    expect(click).toHaveBeenCalledOnce();
  });

  it('download() setzt Dateinamen und klickt den Anchor', () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    download(blob(), 'griffe.csv');
    expect(click).toHaveBeenCalledOnce();
  });
});

describe('Capacitor-Shell (M6b)', () => {
  function stubNative(share: ReturnType<typeof vi.fn>): void {
    vi.stubGlobal('Capacitor', {
      isNativePlatform: () => true,
      Plugins: {
        Filesystem: {
          writeFile: vi.fn().mockResolvedValue({ uri: 'file:///cache/topo.png' }),
        },
        Share: { share },
      },
    });
  }

  it('teilt über Filesystem+Share-Plugins statt Download', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    stubNative(share);
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    expect(await shareOrDownload(blob(), 'topo.png', 'Feingewicht')).toBe('shared');
    expect(share).toHaveBeenCalledWith({ title: 'Feingewicht', files: ['file:///cache/topo.png'] });
    expect(click).not.toHaveBeenCalled();
  });

  it('Abbruch im nativen Sheet ⇒ cancelled, Plugin-Fehler ⇒ failed', async () => {
    stubNative(vi.fn().mockRejectedValue(new Error('Share canceled')));
    expect(await shareOrDownload(blob(), 'a.txt')).toBe('cancelled');
    stubNative(vi.fn().mockRejectedValue(new Error('kaputt')));
    expect(await shareOrDownload(blob(), 'a.txt')).toBe('failed');
  });
});

describe('Persistent Storage (M5)', () => {
  it('fordert persist() an, wenn noch nicht persistiert', async () => {
    const persist = vi.fn().mockResolvedValue(true);
    vi.stubGlobal('navigator', {
      ...navigator,
      storage: { persisted: vi.fn().mockResolvedValue(false), persist },
    });
    expect(await ensurePersistentStorage()).toBe(true);
    expect(persist).toHaveBeenCalledOnce();
    // zweiter Aufruf: keine erneute Anfrage
    expect(await ensurePersistentStorage()).toBeNull();
    expect(persist).toHaveBeenCalledOnce();
  });

  it('ohne Storage-API oder bei Fehler: null, kein Absturz (NFR-06)', async () => {
    vi.stubGlobal('navigator', { ...navigator, storage: undefined });
    expect(await ensurePersistentStorage()).toBeNull();
    resetPersistRequestForTests();
    vi.stubGlobal('navigator', {
      ...navigator,
      storage: { persisted: vi.fn().mockRejectedValue(new Error('nope')), persist: vi.fn() },
    });
    expect(await ensurePersistentStorage()).toBeNull();
  });
});
