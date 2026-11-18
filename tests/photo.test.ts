import { afterEach, describe, expect, it, vi } from 'vitest';
import { compressPhoto, MAX_EDGE, PhotoError } from '../src/ui/photo';

// happy-dom dekodiert keine Bilder — Bitmap und Canvas werden gestubbt,
// geprüft wird die Pipeline: Skalierung, Seitenverhältnis, Fehlerpfade.
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function stubCanvas(dataUrl = 'data:image/jpeg;base64,/9j/AAAA') {
  const sizes: [number, number][] = [];
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement,
  ) {
    sizes.push([this.width, this.height]);
    return { drawImage: () => {}, imageSmoothingQuality: '' } as unknown as RenderingContext;
  } as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(dataUrl);
  return sizes;
}

const jpeg = () => new Blob(['x'], { type: 'image/jpeg' });

describe('compressPhoto (FR-WALL-02)', () => {
  it('skaliert 12-MP-Foto auf ≤1400 px längste Kante, Seitenverhältnis bleibt', async () => {
    const close = vi.fn();
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn().mockResolvedValue({ width: 4000, height: 3000, close }),
    );
    const sizes = stubCanvas();
    const out = await compressPhoto(jpeg());
    expect(sizes[0]).toEqual([MAX_EDGE, 1050]);
    expect(out.aspect).toBeCloseTo(0.75);
    expect(out.dataUrl.startsWith('data:image/jpeg;base64,')).toBe(true);
    expect(close).toHaveBeenCalledOnce(); // Bitmap-Speicher freigegeben
  });

  it('kleine Bilder werden nicht hochskaliert', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn().mockResolvedValue({ width: 800, height: 1200, close() {} }),
    );
    const sizes = stubCanvas();
    await compressPhoto(jpeg());
    expect(sizes[0]).toEqual([800, 1200]);
  });

  it('nicht dekodierbares Format (z. B. HEIC) ⇒ verständlicher Fehler', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('unsupported')));
    vi.stubGlobal(
      'Image',
      class {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        set src(_v: string) {
          queueMicrotask(() => this.onerror?.());
        }
      },
    );
    await expect(compressPhoto(new Blob(['x'], { type: 'image/heic' }))).rejects.toThrow(/HEIC/);
  });

  it('Nicht-Bild-Datei wird abgelehnt', async () => {
    await expect(
      compressPhoto(new Blob(['x'], { type: 'application/pdf' })),
    ).rejects.toBeInstanceOf(PhotoError);
  });

  it('Speichermangel ("data:,") ⇒ Fehler statt kaputtem Foto', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn().mockResolvedValue({ width: 900, height: 900, close() {} }),
    );
    stubCanvas('data:,');
    await expect(compressPhoto(jpeg())).rejects.toThrow(/zu groß/);
  });
});
