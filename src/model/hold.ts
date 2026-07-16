// Datenmodell nach SPEC §9 — Positionen normalisiert (0–1) relativ zur Board-Fläche.

export type HandKind = 'hand' | 'foot';

/** Beta-Hand, "" = keiner Hand zugeordnet. */
export type HandSide = 'L' | 'R' | '';

export type HandShape =
  | 'incut'
  | 'flat'
  | 'sidepull'
  | 'edge'
  | 'jug'
  | 'pinch'
  | 'sloper' // hand
  | 'chip'
  | 'smear'; // foot

export interface Hold {
  id: string;
  kind: HandKind;
  shape: HandShape;
  /** 0..1, horizontal */
  nx: number;
  /** 0..1, vertikal (0 = oben) */
  ny: number;
  /** ~8..30, relative Griffgröße */
  size: number;
  /** freie Notiz, z. B. "Crux-Zielgriff" */
  role: string;
  /** Reihenfolge im Zug, 1-basiert; null = nicht in Beta */
  beta: number | null;
  hand: HandSide;
  /**
   * Zugrichtung in Grad, nur für sidepull (FR-EDIT-08); 0/fehlend = Pfeil
   * rechts wie im Prototyp. Additiv-optional — alte Routen bleiben gültig.
   */
  dir?: number;
}

export const HAND_SHAPES: readonly HandShape[] = [
  'incut',
  'flat',
  'sidepull',
  'edge',
  'jug',
  'pinch',
  'sloper',
];
export const FOOT_SHAPES: readonly HandShape[] = ['edge', 'smear', 'chip'];
