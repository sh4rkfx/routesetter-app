// Kalibrier-Modus (M2, FR-WALL-06): zwei Punkte tippen, Abstand in cm
// eingeben → Route.calib. Ein dritter Tap beginnt die Messung neu.
import { toast } from './toast';
import type { App } from './app';
import { setPanel } from '../util/panels';

export interface CalibController {
  /** Modus starten (Button "Maßstab"). */
  start(): void;
  /** Messpunkt aus dem Pointer-Layer. */
  tap(p: { nx: number; ny: number }): void;
  /** Modus verlassen ohne Änderung (auch bei loadRoute/Undo). */
  cancel(): void;
}

export function initCalib(app: App): CalibController {
  const bar = document.getElementById('calibBar') as HTMLElement;
  const hint = document.getElementById('calibHint') as HTMLElement;
  const cmInput = document.getElementById('calibCm') as HTMLInputElement;
  const apply = document.getElementById('calibApply') as HTMLButtonElement;
  const remove = document.getElementById('calibRemove') as HTMLButtonElement;

  function sync(): void {
    const n = app.store.calibDraft.length;
    hint.textContent =
      n === 0 ? 'Tippe Punkt A' : n === 1 ? 'Tippe Punkt B' : 'Abstand A–B eingeben:';
    apply.disabled = n < 2 || !(Number(cmInput.value) > 0);
    remove.classList.toggle('hidden', !app.store.route.calib);
  }

  function exit(): void {
    app.store.calibMode = false;
    app.store.calibDraft = [];
    setPanel(bar, false);
    app.render();
  }

  function start(): void {
    if (app.store.calibMode) {
      exit();
      return;
    }
    app.store.calibMode = true;
    const c = app.store.route.calib;
    // Bestehende Punkte vorzeigen — dritter Tap misst neu
    app.store.calibDraft = c
      ? [
          { nx: c.ax, ny: c.ay },
          { nx: c.bx, ny: c.by },
        ]
      : [];
    cmInput.value = String(c?.cm ?? 100);
    setPanel(bar, true);
    sync();
    app.render();
  }

  function tap(p: { nx: number; ny: number }): void {
    const d = app.store.calibDraft;
    app.store.calibDraft = d.length >= 2 ? [p] : [...d, p];
    sync();
    app.render();
  }

  apply.onclick = () => {
    const [a, b] = app.store.calibDraft;
    const cm = Number(cmInput.value);
    if (!a || !b || !(cm > 0)) return;
    app.store.route.calib = { ax: a.nx, ay: a.ny, bx: b.nx, by: b.ny, cm };
    app.touch();
    exit();
    toast('Maßstab gesetzt ✓');
  };
  remove.onclick = () => {
    delete app.store.route.calib;
    app.touch();
    exit();
    toast('Maßstab entfernt');
  };
  (document.getElementById('calibCancel') as HTMLElement).onclick = exit;
  cmInput.oninput = sync;
  (document.getElementById('btnCalib') as HTMLElement).onclick = start;

  return { start, tap, cancel: exit };
}
