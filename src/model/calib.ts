// Geometrie der Zwei-Punkt-Kalibrierung (FR-WALL-06): aus zwei Punkten mit
// bekanntem Abstand wird ein uniformer cm-Maßstab im viewBox-Raum.
import type { Route } from './route';
import { viewBoxOf } from './route';

export const DEFAULT_BODY_HEIGHT = 170;

/** Mindestabstand der Kalibrier-Punkte in viewBox-Einheiten (~1 % der Breite). */
const MIN_UNIT_DIST = 10;

/**
 * cm pro viewBox-Einheit, oder null wenn keine (oder eine degenerierte)
 * Kalibrierung vorliegt (Punkte zu nah beieinander, cm ≤ 0).
 */
export function cmPerUnit(route: Route): number | null {
  const c = route.calib;
  if (!c) return null;
  const vb = viewBoxOf(route);
  const d = Math.hypot((c.bx - c.ax) * vb.w, (c.by - c.ay) * vb.h);
  if (d < MIN_UNIT_DIST || !(c.cm > 0)) return null;
  return c.cm / d;
}

/** Realer Abstand zweier normalisierter Punkte in cm; null ohne Maßstab. */
export function distanceCm(
  route: Route,
  a: { nx: number; ny: number },
  b: { nx: number; ny: number },
): number | null {
  const k = cmPerUnit(route);
  if (k == null) return null;
  const vb = viewBoxOf(route);
  return Math.hypot((b.nx - a.nx) * vb.w, (b.ny - a.ny) * vb.h) * k;
}
