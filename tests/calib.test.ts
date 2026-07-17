import { describe, expect, it } from 'vitest';
import { cmPerUnit, distanceCm } from '../src/model/calib';
import { blankRoute, validateRoute } from '../src/model/route';
import { pickScaleCm, renderOverlay } from '../src/render/engine';
import { parseRouteJSON, routeToJSON } from '../src/storage/backup';

// Uniforme Test-Lane 160×260 cm: damit der 2-Punkt-Maßstab exakt ist,
// muss imgAspect dem realen Seitenverhältnis entsprechen (260/160).
const LANE_W = 160;
const LANE_H = 260;

function at(x: number, y: number): { nx: number; ny: number } {
  return { nx: x / LANE_W, ny: 1 - y / LANE_H };
}

function calibratedRoute() {
  const r = blankRoute();
  r.imgAspect = LANE_H / LANE_W;
  // Referenz: zwei Punkte horizontal, real 100 cm auseinander
  const a = at(20, 50),
    b = at(120, 50);
  r.calib = { ax: a.nx, ay: a.ny, bx: b.nx, by: b.ny, cm: 100 };
  return r;
}

describe('Kalibrierung (FR-WALL-06)', () => {
  it('Golden Sample: Feingewicht-Koordinaten liefern die originalen cm zurück', () => {
    const r = calibratedRoute();
    // H1 (60,140) → H2 (100,145): √(40² + 5²) ≈ 40,31 cm (SPEC Anhang B Daten)
    expect(distanceCm(r, at(60, 140), at(100, 145))).toBeCloseTo(Math.hypot(40, 5), 1);
    // H2 (100,145) → H3 (130,178): √(30² + 33²) ≈ 44,60 cm
    expect(distanceCm(r, at(100, 145), at(130, 178))).toBeCloseTo(Math.hypot(30, 33), 1);
    // vertikale Strecke: F1 (70,55) → H1 (60,140)
    expect(distanceCm(r, at(70, 55), at(60, 140))).toBeCloseTo(Math.hypot(10, 85), 1);
  });

  it('cmPerUnit: 160-cm-Lane auf 1000 Einheiten ⇒ 0,16 cm/Einheit', () => {
    expect(cmPerUnit(calibratedRoute())).toBeCloseTo(160 / 1000, 5);
  });

  it('ohne Kalibrierung: null (Features bleiben stumm statt falsch)', () => {
    const r = blankRoute();
    expect(cmPerUnit(r)).toBeNull();
    expect(distanceCm(r, { nx: 0, ny: 0 }, { nx: 1, ny: 1 })).toBeNull();
  });

  it('degenerierte Kalibrierung (Punkte fast identisch) ⇒ null', () => {
    const r = blankRoute();
    r.calib = { ax: 0.5, ay: 0.5, bx: 0.5005, by: 0.5, cm: 100 };
    expect(cmPerUnit(r)).toBeNull();
  });

  it('Validierung: calib/bodyHeight additiv, ungültige Werte abgelehnt', () => {
    const r = calibratedRoute();
    r.bodyHeight = 182;
    expect(validateRoute(r)).toBe(true);
    expect(validateRoute(blankRoute())).toBe(true); // ohne beide Felder
    const bad = calibratedRoute() as unknown as { calib: { cm: unknown } };
    bad.calib.cm = -5;
    expect(validateRoute(bad)).toBe(false);
    const bad2 = calibratedRoute() as unknown as { calib: { ax: unknown } };
    bad2.calib.ax = 2;
    expect(validateRoute(bad2)).toBe(false);
  });

  it('überlebt JSON-Backup-Round-Trip (FR-DATA-04)', () => {
    const r = calibratedRoute();
    r.bodyHeight = 165;
    const back = parseRouteJSON(routeToJSON(r));
    expect(back.calib).toEqual(r.calib);
    expect(back.bodyHeight).toBe(165);
  });
});

describe('Maßstabs-Rendering (M2)', () => {
  const view = { betaOn: false, labelsOn: false, selId: null };
  const fresh = () =>
    document.createElementNS('http://www.w3.org/2000/svg', 'svg') as SVGSVGElement;

  it('pickScaleCm wählt runde Werte nahe 20 % der Breite', () => {
    // 0,16 cm/Einheit × 1000 Einheiten = 160-cm-Wand ⇒ Ziel 32 cm ⇒ 25
    expect(pickScaleCm(0.16, 1000)).toBe(25);
    // 4-m-Wand ⇒ Ziel 80 cm ⇒ 75
    expect(pickScaleCm(0.4, 1000)).toBe(75);
  });

  it('kalibriert: Skalenbalken mit cm-Label, Export-sicher (keine CSS-Variablen)', () => {
    const svg = fresh();
    renderOverlay(svg, calibratedRoute(), view);
    expect(svg.querySelector('.scalebar')).not.toBeNull();
    expect(svg.innerHTML).toContain('25 cm');
    expect(svg.innerHTML).not.toContain('var(--');
  });

  it('unkalibriert: kein Balken (Bestandsverhalten unverändert)', () => {
    const svg = fresh();
    renderOverlay(svg, blankRoute(), view);
    expect(svg.querySelector('.scalebar')).toBeNull();
  });

  it('Kalibrier-Modus: Punkt-Marker A/B + Linie statt Balken', () => {
    const svg = fresh();
    renderOverlay(svg, calibratedRoute(), {
      ...view,
      calibMode: true,
      calibDraft: [
        { nx: 0.2, ny: 0.5 },
        { nx: 0.8, ny: 0.5 },
      ],
    });
    expect(svg.querySelector('.scalebar')).toBeNull();
    expect(svg.querySelector('.calibdraft')).not.toBeNull();
    expect(svg.innerHTML).toContain('>A</text>');
    expect(svg.innerHTML).toContain('>B</text>');
  });
});
