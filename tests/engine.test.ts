import { describe, expect, it } from 'vitest';
import { blob, hashId, renderOverlay, viewBoxOf } from '../src/render/engine';
import { validateRoute } from '../src/model/route';
import { feingewicht } from './fixtures/feingewicht';

function freshSvg(): SVGSVGElement {
  return document.createElementNS('http://www.w3.org/2000/svg', 'svg') as SVGSVGElement;
}

const view = { betaOn: true, labelsOn: true, selId: null };

describe('Determinismus (SPEC §11, §18.3)', () => {
  it('blob: gleicher Seed ⇒ identischer Pfad', () => {
    const a = blob(500, 500, 60, hashId('H1'));
    const b = blob(500, 500, 60, hashId('H1'));
    expect(a).toBe(b);
    expect(a).toMatch(/^M[-\d.,]+C/);
  });

  it('blob: andere id ⇒ anderer Pfad', () => {
    expect(blob(500, 500, 60, hashId('H1'))).not.toBe(blob(500, 500, 60, hashId('H2')));
  });

  it('renderOverlay: zweimal rendern ⇒ identischer SVG-Baum', () => {
    const s1 = freshSvg(),
      s2 = freshSvg();
    renderOverlay(s1, feingewicht(), view);
    renderOverlay(s2, feingewicht(), view);
    expect(s1.innerHTML).toBe(s2.innerHTML);
    expect(s1.innerHTML.length).toBeGreaterThan(1000);
  });
});

describe('Fixture "Feingewicht" (SPEC Anhang B)', () => {
  it('ist eine gültige Route: 7 Hände, 5 Tritte, Ketten LH 3 / RH 4', () => {
    const r = feingewicht();
    expect(validateRoute(r)).toBe(true);
    expect(r.holds.filter((h) => h.kind === 'hand')).toHaveLength(7);
    expect(r.holds.filter((h) => h.kind === 'foot')).toHaveLength(5);
    expect(r.holds.filter((h) => h.hand === 'L' && h.beta != null)).toHaveLength(3);
    expect(r.holds.filter((h) => h.hand === 'R' && h.beta != null)).toHaveLength(4);
  });

  it('Snapshot der Blob-Pfade (Golden Sample)', () => {
    const svg = freshSvg();
    renderOverlay(svg, feingewicht(), view);
    const paths = [...svg.querySelectorAll('.hold-hit')].map((g) => {
      const d = g.querySelector('path')?.getAttribute('d');
      return `${g.getAttribute('data-id')}: ${d}`;
    });
    expect(paths).toMatchSnapshot();
  });

  it('rendert Labels H1..H7/F1..F5, Beta-Badges und -Linien', () => {
    const svg = freshSvg();
    renderOverlay(svg, feingewicht(), view);
    const html = svg.innerHTML;
    for (const label of ['H1', 'H7', 'F1', 'F5']) expect(html).toContain(`>${label}</text>`);
    // 7 Beta-Griffe ⇒ 7 Badges; Ketten LH(3)+RH(4) ⇒ 2+3 = 5 Linien
    expect(svg.querySelectorAll('line[stroke-dasharray="1 12"]')).toHaveLength(5);
    expect(html).toContain('#6fa8ff');
    expect(html).toContain('#ff556e');
  });

  it('keine CSS-Variablen in SVG-Attributen (PNG-Export-Falle, SPEC §11)', () => {
    const svg = freshSvg();
    renderOverlay(svg, feingewicht(), view);
    expect(svg.innerHTML).not.toContain('var(--');
  });
});

describe('renderOverlay-Verhalten', () => {
  it('setzt viewBox aus imgAspect und zeichnet Raster-Schema ohne Foto', () => {
    const svg = freshSvg();
    const r = feingewicht();
    renderOverlay(svg, r, view);
    expect(viewBoxOf(r)).toEqual({ w: 1000, h: 1300 });
    expect(svg.getAttribute('viewBox')).toBe('0 0 1000 1300');
    expect(svg.querySelectorAll('circle[fill-opacity="0.06"]').length).toBeGreaterThan(20);
  });

  it('markiert Auswahl über data-sel', () => {
    const svg = freshSvg();
    renderOverlay(svg, feingewicht(), { ...view, selId: 'H3' });
    expect(svg.querySelector('[data-id="H3"]')?.getAttribute('data-sel')).toBe('1');
    expect(svg.querySelector('[data-id="H1"]')?.getAttribute('data-sel')).toBe('0');
  });

  it('labelsOn=false blendet Labels aus, betaOn=false setzt Layer-Opacity 0', () => {
    const svg = freshSvg();
    renderOverlay(svg, feingewicht(), { betaOn: false, labelsOn: false, selId: null });
    expect(svg.innerHTML).not.toContain('>H1</text>');
    expect(svg.querySelector('g[style]')?.getAttribute('opacity')).toBe('0');
  });
});
