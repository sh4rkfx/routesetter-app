// Tastatur-Bedienung (NFR-04). Griffe waren seit M0 fokussierbar
// (tabindex), aber nicht bedienbar — jetzt:
//   Enter/Leertaste auf Griff  → auswählen (Griff-Panel)
//   Pfeiltasten               → ausgewählten Griff verschieben (+Umschalt: weiter)
//   Entf/Rücktaste            → ausgewählten Griff löschen
//   Esc                       → oberstes Panel/Modus schließen
//   Strg/Cmd+Z, +Umschalt / Y → Rückgängig / Wiederholen
//   Strg/Cmd+S                → Speichern
export interface KeyboardActions {
  undo(): void;
  redo(): void;
  save(): void;
  /** Griff per id auswählen (Fokus auf SVG-Gruppe + Enter). */
  select(id: string): void;
  /** Ausgewählten Griff um (dx, dy) normalisiert verschieben; false = keiner gewählt. */
  nudge(dx: number, dy: number): boolean;
  /** Ausgewählten Griff löschen; false = keiner gewählt. */
  deleteSelected(): boolean;
  /** Oberstes Panel/Modus schließen; false = nichts offen. */
  escape(): boolean;
}

const STEP = 0.005;
const STEP_BIG = 0.025;

function isTextInput(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  if (t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT') return true;
  if (t.tagName !== 'INPUT') return false;
  const type = (t as HTMLInputElement).type;
  return !['button', 'checkbox', 'radio', 'range', 'file'].includes(type);
}

export function attachKeyboard(a: KeyboardActions): void {
  window.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();

    // Speichern auch aus Textfeldern heraus (überschreibt Browser-Dialog)
    if (mod && k === 's') {
      e.preventDefault();
      a.save();
      return;
    }
    // Esc schließt immer — auch aus Eingabefeldern
    if (e.key === 'Escape') {
      if (a.escape()) e.preventDefault();
      return;
    }
    // Textfelder/Slider behalten ihre native Tastatur (inkl. eigenem Undo)
    if (isTextInput(e.target)) return;

    if (mod && k === 'z') {
      e.preventDefault();
      if (e.shiftKey) a.redo();
      else a.undo();
      return;
    }
    if (mod && k === 'y') {
      e.preventDefault();
      a.redo();
      return;
    }
    if (mod || e.altKey) return;

    const target = e.target as Element | null;
    const hold = target?.closest?.('.hold-hit') as SVGElement | null;
    if (hold && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      if (hold.dataset.id) a.select(hold.dataset.id);
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (a.deleteSelected()) e.preventDefault();
      return;
    }
    const s = e.shiftKey ? STEP_BIG : STEP;
    const dir: Record<string, [number, number]> = {
      ArrowLeft: [-s, 0],
      ArrowRight: [s, 0],
      ArrowUp: [0, -s],
      ArrowDown: [0, s],
    };
    const d = dir[e.key];
    if (d && a.nudge(d[0], d[1])) e.preventDefault();
  });
}
