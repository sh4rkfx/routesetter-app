// Konstanten aus dem Prototyp (SPEC §9) — Grade, Farbpalette, Formen, Default-Größen.
import type { HandKind, HandShape } from './hold';

export const GRADES: readonly string[] = [
  '4',
  '5a',
  '5b',
  '5c',
  '6a',
  '6a+',
  '6b',
  '6b+',
  '6c',
  '7a',
  '7a+',
  '7b',
];

export interface GradeColor {
  /** Anzeigename */
  n: string;
  /** Highlight (oben-links im radialen Verlauf) */
  hi: string;
  /** Basisfarbe */
  c: string;
  /** Schatten */
  lo: string;
}

export const COLORS: readonly GradeColor[] = [
  { n: 'Orange', hi: '#ffb07a', c: '#ff6a2b', lo: '#b8410f' },
  { n: 'Rot', hi: '#ff9a9a', c: '#f03e3e', lo: '#a31414' },
  { n: 'Blau', hi: '#93c0ff', c: '#3b82f6', lo: '#1e4fb0' },
  { n: 'Grün', hi: '#8ce3b4', c: '#22b266', lo: '#0f7a44' },
  { n: 'Gelb', hi: '#ffe79a', c: '#f2c023', lo: '#b08a00' },
  { n: 'Pink', hi: '#f9a8d4', c: '#ec4899', lo: '#a81e63' },
  { n: 'Türkis', hi: '#8ff0e6', c: '#14b8a6', lo: '#0a7266' },
  { n: 'Weiß', hi: '#ffffff', c: '#e6e6e6', lo: '#9a9a9a' },
];

/** Wählbare Formen pro Kind, mit deutschem Label. */
export const SHAPES: Record<HandKind, readonly (readonly [HandShape, string])[]> = {
  hand: [
    ['incut', 'Incut'],
    ['flat', 'Flat'],
    ['sidepull', 'Sidepull'],
    ['edge', 'Kante'],
    ['jug', 'Jug'],
    ['pinch', 'Pinch'],
    ['sloper', 'Sloper'],
  ],
  foot: [
    ['edge', 'Kante'],
    ['smear', 'Smear'],
    ['chip', 'Chip'],
  ],
};

/** Default-Größe pro Form (Formen ohne Eintrag: 16, wie im Prototyp). */
export const SHDEF: Partial<Record<HandShape, number>> = {
  incut: 16,
  flat: 16,
  sidepull: 16,
  edge: 16,
  jug: 22,
  pinch: 15,
  sloper: 18,
};

export const DEFAULT_HOLD_SIZE = 16;

/** Beta-Linienfarben (SPEC §11): LH blau, RH rot. */
export const LH_COLOR = '#6fa8ff';
export const RH_COLOR = '#ff556e';

function hx(c: string): [number, number, number] {
  let s = c.replace('#', '');
  if (s.length === 3)
    s = s
      .split('')
      .map((x) => x + x)
      .join('');
  return [0, 2, 4].map((i) => parseInt(s.substr(i, 2), 16)) as [number, number, number];
}

/** Linear zwischen zwei Hex-Farben mischen (t ∈ 0..1). */
export function mix(a: string, b: string, t: number): string {
  const pa = hx(a),
    pb = hx(b);
  return (
    '#' +
    ([0, 1, 2] as const)
      .map((i) =>
        Math.round(pa[i] + (pb[i] - pa[i]) * t)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}
