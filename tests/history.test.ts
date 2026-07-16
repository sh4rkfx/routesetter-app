import { describe, expect, it } from 'vitest';
import { History } from '../src/editor/history';

type S = { n: number };
const mk = () => new History<S>((v) => ({ ...v }), 50);

describe('History (FR-EDIT-09)', () => {
  it('undo/redo laufen durch die Zustände', () => {
    const h = mk();
    h.reset({ n: 0 });
    h.push({ n: 1 });
    h.push({ n: 2 });
    expect(h.canUndo()).toBe(true);
    expect(h.undo()).toEqual({ n: 1 });
    expect(h.undo()).toEqual({ n: 0 });
    expect(h.canUndo()).toBe(false);
    expect(h.undo()).toBeNull();
    expect(h.redo()).toEqual({ n: 1 });
    expect(h.redo()).toEqual({ n: 2 });
    expect(h.canRedo()).toBe(false);
    expect(h.redo()).toBeNull();
  });

  it('neue Änderung nach Undo verwirft den Redo-Zweig', () => {
    const h = mk();
    h.reset({ n: 0 });
    h.push({ n: 1 });
    h.push({ n: 2 });
    h.undo();
    h.push({ n: 99 });
    expect(h.canRedo()).toBe(false);
    expect(h.undo()).toEqual({ n: 1 });
    expect(h.redo()).toEqual({ n: 99 });
  });

  it('liefert Kopien, keine Referenzen', () => {
    const h = mk();
    h.reset({ n: 0 });
    h.push({ n: 1 });
    const a = h.undo()!;
    a.n = 42;
    expect(h.redo()).toEqual({ n: 1 });
  });

  it('hält mindestens 20 Schritte (Cap 50), älteste fallen raus', () => {
    const h = mk();
    h.reset({ n: 0 });
    for (let i = 1; i <= 80; i++) h.push({ n: i });
    let steps = 0;
    let last: S | null = null;
    while (h.canUndo()) {
      last = h.undo();
      steps++;
    }
    expect(steps).toBeGreaterThanOrEqual(20);
    expect(last).toEqual({ n: 80 - steps });
    expect(h.canRedo()).toBe(true);
  });

  it('reset verwirft die Historie', () => {
    const h = mk();
    h.reset({ n: 0 });
    h.push({ n: 1 });
    h.reset({ n: 5 });
    expect(h.canUndo()).toBe(false);
    expect(h.canRedo()).toBe(false);
  });
});
