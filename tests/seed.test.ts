import { describe, expect, it } from 'vitest';
import { seedHolds } from '../src/generator/seed';
import type { Hold } from '../src/model/hold';
import { blankRoute, renumberBeta, validateRoute } from '../src/model/route';

const RUNS = 30;

function avg(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

function sample(grade: string, angle = 0): { hands: Hold[]; feet: Hold[] } {
  const { holds } = seedHolds(grade, angle);
  return {
    hands: holds.filter((h) => h.kind === 'hand'),
    feet: holds.filter((h) => h.kind === 'foot'),
  };
}

describe('Seed-Generator (FR-GEN-01..03, SPEC §12/§16)', () => {
  it('7a liefert im Schnitt kleinere Griffe als 5a', () => {
    const size = (g: string) =>
      avg(Array.from({ length: RUNS }, () => avg(sample(g).hands.map((h) => h.size))));
    expect(size('7a')).toBeLessThan(size('5a') - 3);
  });

  it('7a streut horizontal weiter und hat mehr Züge als 5a', () => {
    const spread = (g: string) =>
      avg(
        Array.from({ length: RUNS }, () =>
          avg(
            sample(g)
              .hands.filter((h) => h.beta != null)
              .map((h) => Math.abs(h.nx - 0.5)),
          ),
        ),
      );
    expect(spread('7a')).toBeGreaterThan(spread('5a'));
    expect(seedHolds('7a', 0).moves).toBeGreaterThan(seedHolds('5a', 0).moves);
  });

  it('Struktur: Match-Start, Top-Jug, alternierende Beta, Füße ~70 %', () => {
    const { holds, moves } = seedHolds('6a', 0);
    const hands = holds.filter((h) => h.kind === 'hand');
    // Startgriffe: Match ohne Beta (LH) + erster Zug (RH)
    expect(hands.filter((h) => h.role === 'Start')).toHaveLength(2);
    expect(hands[0]!.beta).toBeNull();
    expect(hands[hands.length - 1]!.shape).toBe('jug');
    expect(hands[hands.length - 1]!.role).toBe('Top');
    const chain = hands.filter((h) => h.beta != null);
    chain.forEach((h, i) => expect(h.hand).toBe(i % 2 === 0 ? 'R' : 'L'));
    expect(holds.filter((h) => h.kind === 'foot').length).toBe(
      Math.max(3, Math.round(moves * 0.7)),
    );
  });

  it('Überhang + hoher Grad streut Sloper ein', () => {
    const shapes = new Set(sample('7a', 25).hands.map((h) => h.shape));
    expect(shapes.has('sloper')).toBe(true);
  });

  it('Ergebnis ist voll editierbar und valide (kein Read-only)', () => {
    const r = blankRoute();
    r.holds = seedHolds('6b', 10).holds;
    renumberBeta(r);
    expect(validateRoute(r)).toBe(true);
    expect(Object.isFrozen(r.holds)).toBe(false);
    const h = r.holds[0]!;
    h.nx = 0.42;
    h.size = 25;
    expect(r.holds[0]).toMatchObject({ nx: 0.42, size: 25 });
  });

  it('alle Positionen bleiben im gültigen Bereich (0–1, geclampt)', () => {
    for (const g of ['4', '6a', '7b']) {
      for (const h of seedHolds(g, 40).holds) {
        expect(h.nx).toBeGreaterThanOrEqual(0.12);
        expect(h.nx).toBeLessThanOrEqual(0.86);
        expect(h.ny).toBeGreaterThanOrEqual(0);
        expect(h.ny).toBeLessThanOrEqual(0.93);
      }
    }
  });
});
