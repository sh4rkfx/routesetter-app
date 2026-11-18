// Reach-/Morpho-Check (M2, §12-Backlog): Zugweiten in cm entlang der
// globalen Beta-Reihenfolge, bewertet relativ zur Referenz-Körpergröße.
import type { Hold } from './hold';
import type { Route } from './route';
import { cmPerUnit, DEFAULT_BODY_HEIGHT, distanceCm } from './calib';
import { GRADES } from './palette';
import { clamp } from '../util/math';

export type ReachLevel = 'ok' | 'wide' | 'morpho';

export interface MoveCheck {
  from: Hold;
  to: Hold;
  cm: number;
  level: ReachLevel;
}

/** Schwellen als Anteil der Körpergröße (Heuristik, abgesegnet in M2-Konzept). */
export const REACH_WIDE_FACTOR = 0.65;
export const REACH_MORPHO_FACTOR = 0.75;

/** Griffe mit Beta, sortiert = Zugsequenz (globale Beta-Reihenfolge). */
export function betaSequence(route: Route): Hold[] {
  return route.holds
    .filter((h) => h.beta != null)
    .sort((a, b) => (a.beta as number) - (b.beta as number));
}

/**
 * Zugweiten mit Bewertung; null ohne (gültige) Kalibrierung —
 * die UI zeigt dann einen Hinweis statt falscher Zahlen.
 */
export function reachChecks(route: Route): MoveCheck[] | null {
  if (cmPerUnit(route) == null) return null;
  const bh = route.bodyHeight ?? DEFAULT_BODY_HEIGHT;
  const wide = bh * REACH_WIDE_FACTOR;
  const morpho = bh * REACH_MORPHO_FACTOR;
  const seq = betaSequence(route);
  const out: MoveCheck[] = [];
  for (let i = 0; i < seq.length - 1; i++) {
    const from = seq[i]!,
      to = seq[i + 1]!;
    const cm = distanceCm(route, from, to) as number;
    out.push({ from, to, cm, level: cm > morpho ? 'morpho' : cm > wide ? 'wide' : 'ok' });
  }
  return out;
}

/* ---------- Grad-Konsistenz (§12-Formeln rückwärts) ---------- */

export interface GradeExpectation {
  /** typische Griffgröße (Seed-baseSize) */
  size: number;
  /** typische Zuglänge, normalisiert (aus rise + Zick-Zack-Streuung) */
  move: number;
  /** typische Zahl der Beta-Züge (moves + Startgriff) */
  moves: number;
}

function expectationFor(gi: number): GradeExpectation {
  const moves = clamp(4 + Math.round(gi * 0.7), 4, 10);
  const spread = clamp(0.1 + gi * 0.012, 0.1, 0.24);
  return {
    size: clamp(20 - gi * 1.1, 9, 20),
    // Konsekutive Seed-Züge wechseln die Seite: Δx ≈ 1,8 × spread
    move: Math.hypot(0.82 / (moves + 1), 1.8 * spread),
    moves: moves + 1,
  };
}

export function gradeExpectation(grade: string): GradeExpectation {
  return expectationFor(Math.max(0, GRADES.indexOf(grade)));
}

/** Grad, dessen typische Griffgröße dem Mittelwert am nächsten kommt. */
function nearestGradeBySize(avg: number): string {
  let best = 0;
  for (let i = 1; i < GRADES.length; i++)
    if (Math.abs(expectationFor(i).size - avg) < Math.abs(expectationFor(best).size - avg))
      best = i;
  return GRADES[best]!;
}

const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Toleranzen um die Seed-Erwartung (Heuristik). */
const SIZE_TOL = 1.3;
const MOVE_TOL_HI = 1.35;
const MOVE_TOL_LO = 0.65;
const MOVES_TOL = 2;

/**
 * Max. 3 priorisierte Hinweise, rein informativ. Arbeitet in
 * normalisierten Einheiten und braucht daher keine Kalibrierung.
 */
export function gradeFindings(route: Route): string[] {
  const hands = route.holds.filter((h) => h.kind === 'hand');
  if (!hands.length) return [];
  const g = route.grade;
  const exp = gradeExpectation(g);
  const out: string[] = [];

  const avgSize = mean(hands.map((h) => h.size));
  if (avgSize > exp.size * SIZE_TOL)
    out.push(
      `Griffe im Schnitt ${Math.round(avgSize)} — eher ${nearestGradeBySize(avgSize)}-typisch als ${g}.`,
    );
  else if (avgSize < exp.size / SIZE_TOL)
    out.push(
      `Griffe im Schnitt ${Math.round(avgSize)} — kleiner als ${g}-typisch (eher ${nearestGradeBySize(avgSize)}).`,
    );

  const seq = betaSequence(route);
  if (seq.length >= 2) {
    const moves: number[] = [];
    for (let i = 0; i < seq.length - 1; i++)
      moves.push(Math.hypot(seq[i + 1]!.nx - seq[i]!.nx, seq[i + 1]!.ny - seq[i]!.ny));
    const avgMove = mean(moves);
    if (avgMove > exp.move * MOVE_TOL_HI)
      out.push(`Züge im Schnitt weiter als ${g}-typisch — gewollte Crux oder Grad prüfen.`);
    else if (avgMove < exp.move * MOVE_TOL_LO)
      out.push(`Züge enger als ${g}-typisch — Route liest sich eher leichter.`);
    if (seq.length > exp.moves + MOVES_TOL)
      out.push(`${seq.length} Beta-Züge — ${g}-typisch wären ~${exp.moves}.`);
    else if (seq.length < exp.moves - MOVES_TOL)
      out.push(`Nur ${seq.length} Beta-Züge — ${g}-typisch wären ~${exp.moves}.`);
  } else {
    out.push('Beta setzen (β-Werkzeug), um Zugweiten und Zuganzahl zu prüfen.');
  }
  return out.slice(0, 3);
}
