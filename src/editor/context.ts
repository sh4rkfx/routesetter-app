// Schmale Schnittstelle Editor ⇄ App-State (implementiert in ui/app.ts).
// Hält die Editor-Module frei von App-Verdrahtung und DOM-Boot.
import type { HandKind, HandShape, Hold } from '../model/hold';
import type { Route } from '../model/route';

/** Aktives Werkzeug: Griff/Tritt-Form platzieren oder Beta-Modus (FR-BETA-04). */
export interface Tool {
  kind: HandKind | 'beta';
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
