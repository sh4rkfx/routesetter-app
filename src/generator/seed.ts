// Offline-Seed-Generator (FR-GEN-01..03, SPEC §12) — 1:1 aus dem Prototyp.
// Deterministisch-heuristisch bis auf Zufallsstreuung (reproduzierbarer
// Seed-Wert kommt mit FR-GEN-04 in M1+).
import type { Hold } from '../model/hold';
import { GRADES } from '../model/palette';
import { clamp } from '../util/math';
import { uid } from '../model/route';

export interface SeedResult {
  holds: Hold[];
  /** Anzahl Züge (ohne Startgriff m=0), für die Erfolgsmeldung. */
  moves: number;
}

/**
 * Erzeugt eine editierbare Griff-Leiter nach Grad/Winkel:
 * höherer Grad ⇒ kleinere Griffe, größere Streuung, mehr Züge (FR-GEN-02).
 */
export function seedHolds(grade: string, angle: number): SeedResult {
  const gi = GRADES.indexOf(grade);
  const moves = clamp(4 + Math.round(gi * 0.7), 4, 10);
  const baseSize = clamp(20 - gi * 1.1, 9, 20); // Griffgröße sinkt mit Grad
  const spread = clamp(0.1 + gi * 0.012, 0.1, 0.24); // horizontale Streuung
  const rise = 0.82 / (moves + 1); // vertikaler Schritt
  const overhang = angle > 15;

  const holds: Hold[] = [];
  for (let m = 0; m <= moves; m++) {
    const hand = m % 2 === 0 ? 'R' : 'L';
    // Zick-Zack + etwas Rauschen
    const dir = m % 2 === 0 ? 1 : -1;
    const x = clamp(0.5 + dir * spread * (0.6 + Math.random() * 0.6), 0.16, 0.84);
    const y = clamp(0.9 - m * rise - Math.random() * 0.02, 0.08, 0.92);
    let shape: Hold['shape'] =
      m === moves
        ? 'jug'
        : gi >= 6
          ? m % 3 === 0
            ? 'flat'
            : 'incut'
          : m % 4 === 0
            ? 'edge'
            : 'incut';
    if (overhang && gi >= 6 && m % 3 === 1) shape = 'sloper';
    const size = m === moves ? baseSize + 6 : baseSize * (0.85 + Math.random() * 0.3);
    holds.push({
      id: uid(),
      kind: 'hand',
      shape,
      nx: x,
      ny: y,
      size: Math.round(size),
      role: m === 0 ? 'Start' : m === moves ? 'Top' : m === Math.ceil(moves * 0.6) ? 'Crux' : '',
      beta: m + 1,
      hand,
    });
  }
  // zweiter Startgriff (Match) links versetzt
  const first = holds[0]!;
  holds.unshift({
    id: uid(),
    kind: 'hand',
    shape: 'incut',
    nx: clamp(first.nx - 0.14, 0.12, 0.8),
    ny: clamp(first.ny + 0.01, 0, 0.93),
    size: Math.round(baseSize),
    role: 'Start',
    beta: null,
    hand: 'L',
  });
  // Füße: kleine Kanten/Smears unter den Handzügen (~70 % der Zugzahl)
  const feet = Math.max(3, Math.round(moves * 0.7));
  for (let f = 0; f < feet; f++) {
    holds.push({
      id: uid(),
      kind: 'foot',
      shape: f % 3 === 2 ? 'smear' : 'edge',
      nx: clamp(0.5 + (f % 2 ? 1 : -1) * (0.1 + Math.random() * 0.12), 0.14, 0.86),
      ny: clamp(0.86 - f * (0.62 / feet), 0.12, 0.9),
      size: f % 3 === 2 ? 12 : 9,
      role: '',
      beta: null,
      hand: '',
    });
  }
  return { holds, moves };
}
