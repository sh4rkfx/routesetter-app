// Ansicht der Wand: Zoomen und Verschieben (FR-EDIT-10). Reine Rechnung, kein DOM.
// Das Brett wird per CSS `translate(tx, ty) scale(s)` mit Ursprung oben links
// transformiert. Punkte sind CSS-px relativ zur ungezoomten Brett-Ecke.
// Die Ansicht wird nicht gespeichert; Griff-Positionen bleiben normalisiert.
import { clamp } from '../util/math';

export interface View {
  s: number;
  tx: number;
  ty: number;
}
export interface Pt {
  x: number;
  y: number;
}

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;
export const IDENTITY: Readonly<View> = Object.freeze({ s: 1, tx: 0, ty: 0 });

export const isZoomed = (v: View): boolean => v.s > MIN_ZOOM + 1e-6;

/** Bildschirmpunkt (relativ zur ungezoomten Brett-Ecke) → Punkt auf dem Brett. */
export function toBoard(v: View, q: Pt): Pt {
  return { x: (q.x - v.tx) / v.s, y: (q.y - v.ty) / v.s };
}

/**
 * Begrenzt Zoom und Verschiebung: Das gezoomte Brett deckt seinen
 * ursprünglichen Rahmen immer ganz ab, es entsteht kein leerer Rand.
 */
export function clampView(v: View, w: number, h: number): View {
  const s = Number.isFinite(v.s) ? clamp(v.s, MIN_ZOOM, MAX_ZOOM) : MIN_ZOOM;
  if (!isZoomed({ s, tx: 0, ty: 0 })) return { ...IDENTITY };
  const tx = Number.isFinite(v.tx) ? clamp(v.tx, w - s * w, 0) : 0;
  const ty = Number.isFinite(v.ty) ? clamp(v.ty, h - s * h, 0) : 0;
  return { s, tx, ty };
}

/** Um `factor` zoomen; der Brett-Punkt unter `q` bleibt dabei unter `q`. */
export function zoomAt(v: View, factor: number, q: Pt, w: number, h: number): View {
  const s = clamp(v.s * factor, MIN_ZOOM, MAX_ZOOM);
  const b = toBoard(v, q);
  return clampView({ s, tx: q.x - s * b.x, ty: q.y - s * b.y }, w, h);
}

export function panBy(v: View, dx: number, dy: number, w: number, h: number): View {
  return clampView({ s: v.s, tx: v.tx + dx, ty: v.ty + dy }, w, h);
}

/**
 * Zwei-Finger-Geste: `start` ist die Ansicht beim Aufsetzen, a0/b0 die
 * Startpunkte der Finger, a1/b1 die aktuellen. Abstand → Zoom,
 * Mittelpunkt → Verschiebung.
 */
export function pinchView(start: View, a0: Pt, b0: Pt, a1: Pt, b1: Pt, w: number, h: number): View {
  const d0 = Math.hypot(b0.x - a0.x, b0.y - a0.y);
  if (d0 < 1) return clampView(start, w, h);
  const d1 = Math.hypot(b1.x - a1.x, b1.y - a1.y);
  const s = clamp((start.s * d1) / d0, MIN_ZOOM, MAX_ZOOM);
  const anchor = toBoard(start, { x: (a0.x + b0.x) / 2, y: (a0.y + b0.y) / 2 });
  const m1 = { x: (a1.x + b1.x) / 2, y: (a1.y + b1.y) / 2 };
  return clampView({ s, tx: m1.x - s * anchor.x, ty: m1.y - s * anchor.y }, w, h);
}
