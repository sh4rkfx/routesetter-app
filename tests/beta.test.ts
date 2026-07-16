import { describe, expect, it } from 'vitest';
import { toggleBeta } from '../src/editor/beta';
import { blankRoute, uid } from '../src/model/route';
import type { Hold } from '../src/model/hold';

function hold(over: Partial<Hold> = {}): Hold {
  return {
    id: uid(),
    kind: 'hand',
    shape: 'incut',
    nx: 0.5,
    ny: 0.5,
    size: 16,
    role: '',
    beta: null,
    hand: '',
    ...over,
  };
}

describe('Beta-Modus (FR-BETA-04)', () => {
  it('tippt Griffe in Reihenfolge mit alternierender Hand', () => {
    const r = blankRoute();
    const a = hold(),
      b = hold(),
      c = hold();
    r.holds.push(a, b, c);
    let counter = 0;
    counter = toggleBeta(r, a, counter);
    counter = toggleBeta(r, b, counter);
    counter = toggleBeta(r, c, counter);
    expect(counter).toBe(3);
    expect([a.beta, b.beta, c.beta]).toEqual([1, 2, 3]);
    expect(a.hand).toBe('L');
    expect(b.hand).toBe('R');
    expect(c.hand).toBe('L');
  });

  it('setzt bestehende Ketten fort (Gegenhand des letzten Zugs)', () => {
    const r = blankRoute();
    const last = hold({ beta: 4, hand: 'L' });
    const next = hold();
    r.holds.push(hold({ beta: 3, hand: 'R' }), last, next);
    const counter = toggleBeta(r, next, 4);
    expect(counter).toBe(5);
    expect(next.beta).toBe(5);
    expect(next.hand).toBe('R');
  });

  it('erneutes Tippen entfernt aus der Beta und nummeriert lückenlos neu', () => {
    const r = blankRoute();
    const a = hold({ beta: 1, hand: 'L' }),
      b = hold({ beta: 2, hand: 'R' }),
      c = hold({ beta: 3, hand: 'L' });
    r.holds.push(a, b, c);
    const counter = toggleBeta(r, b, 3);
    expect(counter).toBe(2);
    expect(b.beta).toBeNull();
    expect(b.hand).toBe('');
    expect([a.beta, c.beta]).toEqual([1, 2]);
  });

  it('Tritte bleiben außen vor', () => {
    const r = blankRoute();
    const f = hold({ kind: 'foot', shape: 'edge' });
    r.holds.push(f);
    expect(toggleBeta(r, f, 0)).toBe(0);
    expect(f.beta).toBeNull();
  });
});
