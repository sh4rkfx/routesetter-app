// Reach-/Morpho-Check (M2, §12-Backlog): Zugweiten in cm entlang der
// globalen Beta-Reihenfolge, bewertet relativ zur Referenz-Körpergröße.
import type { Hold } from './hold';
import type { Route } from './route';
import { cmPerUnit, DEFAULT_BODY_HEIGHT, distanceCm } from './calib';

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
