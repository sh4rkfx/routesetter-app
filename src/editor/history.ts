// Undo/Redo-Historie (FR-EDIT-09, mind. 20 Schritte — hier 50).
// Snapshot-basiert: nach jeder abgeschlossenen Änderung (touch) wird der
// Zustand NACH der Änderung abgelegt; Index 0 ist der Ausgangszustand.
export class History<T> {
  private stack: T[] = [];
  private index = -1;

  constructor(
    private clone: (v: T) => T,
    private cap = 50,
  ) {}

  /** Historie auf einen Ausgangszustand zurücksetzen (z. B. Route geladen). */
  reset(state: T): void {
    this.stack = [this.clone(state)];
    this.index = 0;
  }

  /** Zustand nach einer Änderung ablegen; verwirft den Redo-Zweig. */
  push(state: T): void {
    this.stack.length = this.index + 1;
    this.stack.push(this.clone(state));
    if (this.stack.length > this.cap) this.stack.shift();
    this.index = this.stack.length - 1;
  }

  canUndo(): boolean {
    return this.index > 0;
  }

  canRedo(): boolean {
    return this.index < this.stack.length - 1;
  }

  /** Einen Schritt zurück; liefert eine Kopie des vorherigen Zustands. */
  undo(): T | null {
    if (!this.canUndo()) return null;
    return this.clone(this.stack[--this.index]!);
  }

  /** Einen Schritt vor; liefert eine Kopie des nächsten Zustands. */
  redo(): T | null {
    if (!this.canRedo()) return null;
    return this.clone(this.stack[++this.index]!);
  }
}
