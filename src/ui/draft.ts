// Entwurfs-Sicherung (Robustheit, FR-DATA-03 weitergedacht):
// iOS/Android beenden Hintergrund-Apps ohne beforeunload — ungespeicherte
// Arbeit war dann einfach weg. Jetzt wird jede Änderung entprellt als
// Entwurf in IndexedDB gesichert, zusätzlich sofort bei visibilitychange/
// pagehide (das letzte Ereignis, das Mobilbrowser zuverlässig liefern).
// Beim Start wird ein vorhandener Entwurf wiederhergestellt.
import { blankRoute, cloneRoute } from '../model/route';
import { draftClear, draftGet, draftPut } from '../storage/db';
import { toast } from './toast';
import type { App } from './app';

const DEBOUNCE_MS = 1200;

export interface DraftController {
  /** Nach jeder Änderung: Sicherung einplanen. */
  changed(): void;
  /** Nach Speichern/Laden/Neu: Entwurf ist obsolet. */
  discard(): void;
  /** Einmal beim Start: vorhandenen Entwurf wiederherstellen. */
  restore(): Promise<boolean>;
  /** Sofort sichern (Hintergrund, Tests). */
  flush(): Promise<void>;
}

export function initDraft(app: App): DraftController {
  let timer: number | undefined;

  async function flush(): Promise<void> {
    clearTimeout(timer);
    timer = undefined;
    if (!app.store.dirty) return;
    try {
      await draftPut(cloneRoute(app.store.route));
    } catch {
      // Blockierter Storage: still bleiben — Speichern-Button meldet es (NFR-06)
    }
  }

  function changed(): void {
    clearTimeout(timer);
    timer = window.setTimeout(() => void flush(), DEBOUNCE_MS);
  }

  function discard(): void {
    clearTimeout(timer);
    timer = undefined;
    draftClear().catch(() => {});
  }

  async function restore(): Promise<boolean> {
    let d: Awaited<ReturnType<typeof draftGet>>;
    try {
      d = await draftGet();
    } catch {
      return false;
    }
    // Nutzer hat in der Zwischenzeit schon begonnen ⇒ nichts überschreiben
    if (!d || app.store.dirty) return false;
    app.loadRoute(d.route);
    app.markDirty();
    void flush(); // Entwurf sofort neu sichern (loadRoute hat ihn verworfen)
    const name = d.route.name || 'Unbenannt';
    toast(`Ungespeicherter Entwurf „${name}" wiederhergestellt`, {
      label: 'Verwerfen',
      run: () => {
        app.loadRoute(blankRoute());
        discard();
      },
    });
    return true;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flush();
  });
  window.addEventListener('pagehide', () => void flush());

  return { changed, discard, restore, flush };
}
