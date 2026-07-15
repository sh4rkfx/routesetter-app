import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderOverlay } from '../src/render/engine';
import { exportFilename, exportPNG, serializeOverlay } from '../src/render/export';
import { feingewicht } from './fixtures/feingewicht';

function renderedSvg(): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg') as SVGSVGElement;
  renderOverlay(svg, feingewicht(), { betaOn: true, labelsOn: true, selId: 'H1' });
  return svg;
}

describe('serializeOverlay', () => {
  it('liefert Standalone-SVG ohne Halos und ohne CSS-Variablen', () => {
    const out = serializeOverlay(renderedSvg());
    expect(out).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(out).not.toContain('halo');
    expect(out).not.toContain('var(--');
    expect(out).toContain('radialGradient');
  });

  it('verändert das Original-SVG nicht (Halos bleiben im Editor)', () => {
    const svg = renderedSvg();
    serializeOverlay(svg);
    expect(svg.querySelectorAll('.halo').length).toBeGreaterThan(0);
  });
});

describe('exportFilename', () => {
  it('ersetzt Leerzeichen und hängt Grad an', () => {
    const r = feingewicht();
    expect(exportFilename(r)).toBe('Feingewicht_6a.png');
    r.name = 'Linke Kante lang';
    expect(exportFilename(r)).toBe('Linke_Kante_lang_6a.png');
    r.name = '';
    expect(exportFilename(r)).toBe('route_6a.png');
  });
});

describe('exportPNG (FR-EXP-01)', () => {
  // happy-dom hat kein echtes Canvas/Image-Decoding — Zeichenfläche und
  // Bild-Laden werden gestubbt, geprüft wird der Ablauf (2×-Maße, Titel, Blob).
  afterEach(() => vi.unstubAllGlobals());

  function stubCanvas() {
    const calls: string[] = [];
    const ctx = {
      fillStyle: '',
      font: '',
      fillRect: (...a: number[]) => calls.push('fillRect:' + a.join(',')),
      drawImage: () => calls.push('drawImage'),
      fillText: (t: string) => calls.push('fillText:' + t),
    };
    HTMLCanvasElement.prototype.getContext = (() =>
      ctx as unknown as CanvasRenderingContext2D) as unknown as typeof HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.toBlob = function (cb: BlobCallback) {
      cb(new Blob(['png'], { type: 'image/png' }));
    };
    return calls;
  }

  function stubImage() {
    vi.stubGlobal(
      'Image',
      class {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        set src(_v: string) {
          queueMicrotask(() => this.onload?.());
        }
      },
    );
  }

  it('wirft nicht und erzeugt einen Blob; zeichnet 2× und Titelzeile', async () => {
    const calls = stubCanvas();
    stubImage();
    const blob = await exportPNG(feingewicht(), renderedSvg());
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe('image/png');
    // 1000×1300 viewBox bei Scale 2 ⇒ 2000×2600, Titelbalken bei ch−46
    expect(calls[0]).toBe('fillRect:0,0,2000,2600');
    expect(calls).toContain('fillRect:0,2554,2000,46');
    expect(calls).toContain('fillText:Feingewicht  ·  Font 6a  ·  statisch');
  });

  it('zeichnet das Foto als Hintergrund, wenn vorhanden', async () => {
    const calls = stubCanvas();
    stubImage();
    const r = feingewicht();
    r.image = 'data:image/jpeg;base64,x';
    await exportPNG(r, renderedSvg());
    expect(calls.filter((c) => c === 'drawImage')).toHaveLength(2);
  });
});
