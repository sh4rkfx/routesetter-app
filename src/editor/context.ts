// Schmale Schnittstelle Editor ⇄ App-State (implementiert in ui/app.ts).
// Hält die Editor-Module frei von App-Verdrahtung und DOM-Boot.
import type { HandKind, HandShape, Hold } from '../model/hold';
import type { Route } from '../model/route';

export interface Tool {
  kind: HandKind;
  shape: HandShape;
}

export interface EditorContext {
  readonly route: Route;
  selId: string | null;
  tool: Tool;
  /** Laufender Beta-Zähler (Prototyp: betaCounter). */
  betaCounter: number;
  /** Änderung markieren (updated-Zeitstempel + dirty-Flag). */
  touch(): void;
  /** Overlay neu zeichnen. */
  render(): void;
  openSheet(hold: Hold): void;
  closeSheet(): void;
}
