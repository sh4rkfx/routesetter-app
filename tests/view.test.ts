import { describe, expect, it } from 'vitest';
import {
  IDENTITY,
  MAX_ZOOM,
  clampView,
  isZoomed,
  panBy,
  pinchView,
  toBoard,
  zoomAt,
  type View,
} from '../src/editor/view';

const W = 400;
const H = 520;

describe('Ansicht: Zoomen und Verschieben (FR-EDIT-10)', () => {
  it('Grundzustand ist ungezoomt', () => {
    expect(IDENTITY).toEqual({ s: 1, tx: 0, ty: 0 });
    expect(isZoomed(IDENTITY)).toBe(false);
  });

  it('zoomAt hält den Punkt unter dem Finger fest', () => {
    const q = { x: 100, y: 200 };
    const before = toBoard(IDENTITY, q);
    const v = zoomAt(IDENTITY, 2, q, W, H);
    expect(v.s).toBe(2);
    const after = toBoard(v, q);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it('Zoom bleibt zwischen 1× und 4×', () => {
    expect(zoomAt(IDENTITY, 10, { x: 0, y: 0 }, W, H).s).toBe(MAX_ZOOM);
    expect(zoomAt(IDENTITY, 0.2, { x: 0, y: 0 }, W, H)).toEqual(IDENTITY);
  });

  it('herauszoomen bis 1× führt exakt zurück in den Grundzustand', () => {
    let v = zoomAt(IDENTITY, 3, { x: 50, y: 400 }, W, H);
    v = zoomAt(v, 1 / 3, { x: 300, y: 10 }, W, H);
    expect(v).toEqual(IDENTITY);
  });

  it('Verschieben ist auf die Wand begrenzt: kein leerer Rand im Rahmen', () => {
    const v = zoomAt(IDENTITY, 2, { x: 0, y: 0 }, W, H);
    expect(panBy(v, 999, 999, W, H)).toMatchObject({ tx: 0, ty: 0 });
    expect(panBy(v, -9999, -9999, W, H)).toMatchObject({ tx: W - 2 * W, ty: H - 2 * H });
    // Ungezoomt lässt sich nichts verschieben
    expect(panBy(IDENTITY, 50, 50, W, H)).toEqual(IDENTITY);
  });

  it('clampView korrigiert ungültige Werte', () => {
    const bad: View = { s: 2, tx: 30, ty: -5000 };
    expect(clampView(bad, W, H)).toEqual({ s: 2, tx: 0, ty: H - 2 * H });
    expect(clampView({ s: Number.NaN, tx: 1, ty: 1 }, W, H)).toEqual(IDENTITY);
  });

  it('pinchView: Spreizen zoomt um die Fingermitte, Mitte folgt den Fingern', () => {
    const a0 = { x: 150, y: 250 };
    const b0 = { x: 250, y: 250 };
    // Abstand verdoppelt, Mitte bleibt bei (200, 250)
    const v = pinchView(IDENTITY, a0, b0, { x: 100, y: 250 }, { x: 300, y: 250 }, W, H);
    expect(v.s).toBeCloseTo(2);
    const mid = toBoard(v, { x: 200, y: 250 });
    expect(mid.x).toBeCloseTo(200);
    expect(mid.y).toBeCloseTo(250);

    // Gleicher Abstand, beide Finger 40 px nach links ⇒ reines Verschieben
    const p = pinchView(v, a0, b0, { x: 110, y: 250 }, { x: 210, y: 250 }, W, H);
    expect(p.s).toBeCloseTo(2);
    expect(p.tx).toBeCloseTo(v.tx - 40);
  });

  it('pinchView ignoriert zusammenfallende Startpunkte', () => {
    const p = { x: 10, y: 10 };
    expect(pinchView(IDENTITY, p, p, { x: 0, y: 0 }, { x: 50, y: 50 }, W, H)).toEqual(IDENTITY);
  });
});
