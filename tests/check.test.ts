import { describe, expect, it } from 'vitest';
import {
  gradeExpectation,
  gradeFindings,
  reachChecks,
  REACH_MORPHO_FACTOR,
  REACH_WIDE_FACTOR,
} from '../src/model/check';
import { blankRoute, uid } from '../src/model/route';
import type { Hold } from '../src/model/hold';
import type { Route } from '../src/model/route';
import { renderOverlay } from '../src/render/engine';

// Uniforme 160×260-cm-Lane wie in calib.test.ts
const LANE_W = 160;
const LANE_H = 260;

function at(x: number, y: number): { nx: number; ny: number } {
  return { nx: x / LANE_W, ny: 1 - y / LANE_H };
}

function hold(x: number, y: number, beta: number | null, hand: 'L' | 'R' | '' = 'L'): Hold {
  return { id: uid(), kind: 'hand', shape: 'incut', ...at(x, y), size: 16, role: '', beta, hand };
}

/** Route mit Zügen bekannter Länge (cm): vertikal übereinander. */
function routeWithMoves(gaps: number[]): Route {
  const r = blankRoute();
  r.imgAspect = LANE_H / LANE_W;
  const a = at(20, 50),
    b = at(120, 50);
  r.calib = { ax: a.nx, ay: a.ny, bx: b.nx, by: b.ny, cm: 100 };
  let y = 20;
  r.holds.push(hold(80, y, 1, 'R'));
  gaps.forEach((gap, i) => {
    y += gap;
    r.holds.push(hold(80, y, i + 2, i % 2 ? 'R' : 'L'));
  });
  return r;
}

describe('Reach-/Morpho-Check (M2)', () => {
  it('bewertet Zugweiten relativ zur Körpergröße (Default 170)', () => {
    // 170 cm: weit > 110,5 · morpho > 127,5
    const checks = reachChecks(routeWithMoves([100, 115, 130]))!;
    expect(checks.map((c) => Math.round(c.cm))).toEqual([100, 115, 130]);
    expect(checks.map((c) => c.level)).toEqual(['ok', 'wide', 'morpho']);
  });

  it('bodyHeight verschiebt die Schwellen', () => {
    const r = routeWithMoves([115]);
    r.bodyHeight = 190; // weit erst > 123,5
    expect(reachChecks(r)![0]!.level).toBe('ok');
    r.bodyHeight = 150; // morpho > 112,5
    expect(reachChecks(r)![0]!.level).toBe('morpho');
    expect(REACH_WIDE_FACTOR).toBeLessThan(REACH_MORPHO_FACTOR);
  });

  it('ohne Kalibrierung: null statt falscher Werte', () => {
    const r = routeWithMoves([100]);
    delete r.calib;
    expect(reachChecks(r)).toBeNull();
  });

  it('Engine zeichnet cm-Labels und färbt nach Level (checkOn)', () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg') as SVGSVGElement;
    renderOverlay(svg, routeWithMoves([100, 130]), {
      betaOn: true,
      labelsOn: false,
      selId: null,
      checkOn: true,
    });
    const html = svg.innerHTML;
    expect(svg.querySelector('.checks')).not.toBeNull();
    expect(html).toContain('>100 cm</text>');
    expect(html).toContain('>130 cm</text>');
    expect(html).toContain('#c9cfd8'); // ok
    expect(html).toContain('#ff556e'); // morpho
  });

  it('Grad-Konsistenz: Seed-typische Route ist unauffällig', () => {
    const r = blankRoute(); // grade 6a
    const exp = gradeExpectation('6a');
    // exakt erwartungskonform: Größe, Zuglänge, Zuganzahl aus §12
    const dy = Math.sqrt(Math.max(0, exp.move ** 2 - (1.8 * 0.148) ** 2));
    for (let i = 0; i < exp.moves; i++) {
      r.holds.push({
        id: uid(),
        kind: 'hand',
        shape: 'incut',
        nx: 0.5 + (i % 2 ? -1 : 1) * 0.133,
        ny: 0.9 - i * dy,
        size: Math.round(exp.size),
        role: '',
        beta: i + 1,
        hand: i % 2 ? 'L' : 'R',
      });
    }
    expect(gradeFindings(r)).toEqual([]);
  });

  it('Grad-Konsistenz: zu große Griffe nennen den passenderen Grad', () => {
    const r = blankRoute(); // 6a, typisch 15,6
    r.holds.push(hold(80, 100, 1), hold(80, 130, 2));
    r.holds.forEach((h) => (h.size = 28));
    const f = gradeFindings(r);
    expect(f.some((m) => m.includes('Griffe im Schnitt 28') && m.includes('eher 4'))).toBe(true);
  });

  it('Grad-Konsistenz: weite Züge und fehlende Beta werden gemeldet', () => {
    const wide = blankRoute();
    for (let i = 0; i < 8; i++)
      wide.holds.push({
        id: uid(),
        kind: 'hand',
        shape: 'incut',
        nx: 0.5 + (i % 2 ? -1 : 1) * 0.35,
        ny: 0.9 - i * 0.13,
        size: 16,
        role: '',
        beta: i + 1,
        hand: i % 2 ? 'L' : 'R',
      });
    expect(gradeFindings(wide).some((m) => m.includes('weiter'))).toBe(true);

    const noBeta = blankRoute();
    noBeta.holds.push(hold(80, 100, null));
    expect(gradeFindings(noBeta).some((m) => m.includes('Beta setzen'))).toBe(true);
    expect(gradeFindings(blankRoute())).toEqual([]);
  });

  it('Grad-Konsistenz: maximal 3 Hinweise', () => {
    const r = blankRoute();
    r.holds.push(hold(20, 40, 1), hold(140, 200, 2));
    r.holds.forEach((h) => (h.size = 30));
    expect(gradeFindings(r).length).toBeLessThanOrEqual(3);
  });

  it('checkOn ohne Kalibrierung zeichnet nichts (kein Layer)', () => {
    const r = routeWithMoves([100]);
    delete r.calib;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg') as SVGSVGElement;
    renderOverlay(svg, r, { betaOn: false, labelsOn: false, selId: null, checkOn: true });
    expect(svg.querySelector('.checks')?.childElementCount ?? 0).toBe(0);
  });
});
