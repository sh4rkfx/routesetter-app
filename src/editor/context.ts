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
  /** 'calib' leitet Taps an die Kalibrierung um (M2, FR-WALL-06). */
  readonly mode: 'edit' | 'calib';
  calibTap(p: { nx: number; ny: number }): void;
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
  /** Meldung mit "Rückgängig"-Aktion (löst den letzten Undo-Schritt aus). */
  undoToast(msg: string): void;
}
