import { describe, expect, it } from 'vitest';
import { renderOverlay } from '../src/render/engine';
import { validateRoute } from '../src/model/route';
import { feingewicht } from './fixtures/feingewicht';

const view = { betaOn: false, labelsOn: false, selId: null };

function svgFor(dir?: number): SVGSVGElement {
  const r = feingewicht();
  const h4 = r.holds.find((h) => h.id === 'H4')!; // sidepull der Fixture
  if (dir !== undefined) h4.dir = dir;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg') as SVGSVGElement;
  renderOverlay(svg, r, view);
  return svg;
}

describe('Sidepull-Richtung (FR-EDIT-08)', () => {
  it('dir ist optional und valide; alte Routen ohne dir bleiben gültig', () => {
    const r = feingewicht();
    expect(validateRoute(r)).toBe(true);
    r.holds[3]!.dir = 90;
    expect(validateRoute(r)).toBe(true);
    (r.holds[3] as unknown as Record<string, unknown>).dir = 'rechts';
    expect(validateRoute(r)).toBe(false);
  });

  it('ohne dir rendert der Pfeil wie im Prototyp (keine Rotation)', () => {
    expect(svgFor().innerHTML).not.toContain('rotate(');
  });

  it('dir rotiert den Pfeil um das Griff-Zentrum', () => {
    const html = svgFor(135).innerHTML;
    expect(html).toContain('rotate(135');
    // Rotation nur am Pfeil, nicht am Blob: genau ein transform
    expect(html.match(/transform="rotate/g)).toHaveLength(1);
  });

  it('dir=0 bleibt transformfrei (Default-Optik)', () => {
    expect(svgFor(0).innerHTML).not.toContain('rotate(');
  });
});
