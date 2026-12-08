// App-Boot & State-Verdrahtung: hier laufen Modell, Engine, Editor,
// Generator und Storage zusammen. Einziger Ort mit App-weitem Zustand.
import { cmPerUnit } from '../model/calib';
import type { Route } from '../model/route';
import { blankRoute, cloneRoute, DEFAULT_ASPECT, renumberBeta } from '../model/route';
import { renderOverlay } from '../render/engine';
import { downloadPNG } from '../render/export';
import type { EditorContext, Tool } from '../editor/context';
import { History } from '../editor/history';
import { attachPointer, highlightSel } from '../editor/pointer';
import { initSheet, type SheetController } from '../editor/sheet';
import { buildToolbar } from '../editor/tools';
import { ZOOM_STEP, initZoom } from '../editor/zoom';
import { seedHolds } from '../generator/seed';
import { dbPut, storageErrorMessage } from '../storage/db';
import { ensurePersistentStorage } from '../storage/persist';
import { initCalib, type CalibController } from './calib';
import { initCheckSheet, type CheckController } from './check';
import { initDraft } from './draft';
import { attachKeyboard } from './keyboard';
import { initLibrary } from './library';
import { initMeta, refreshMeta } from './meta';
import { toast } from './toast';
import { showVersion } from './version';
import { isOpen, setDrawerOpen, setPanel, setPressed } from '../util/panels';

export interface AppStore {
  route: Route;
  selId: string | null;
  tool: Tool;
  betaCounter: number;
  betaOn: boolean;
  labelsOn: boolean;
  dirty: boolean;
  /** Kalibrier-Modus (M2, FR-WALL-06) */
  calibMode: boolean;
  calibDraft: { nx: number; ny: number }[];
  /** Check-Ansicht (M2): Zugweiten + Reach-/Morpho-Markierung */
  checkOn: boolean;
}

export interface App {
  store: AppStore;
  touch(): void;
  render(): void;
  applyPhoto(): void;
  /** Route in den Editor laden (nicht dirty, Historie & Entwurf zurückgesetzt). */
  loadRoute(r: Route): void;
  /** Ungespeichert markieren, ohne Undo-Schritt (Import, Entwurf). */
  markDirty(): void;
}

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

export function boot(): App {
  const store: AppStore = {
    route: blankRoute(),
    selId: null,
    tool: { kind: 'hand', shape: 'incut' },
    betaCounter: 0,
    betaOn: false,
    labelsOn: true,
    dirty: false,
    calibMode: false,
    calibDraft: [],
    checkOn: false,
  };

  const svg = $('overlay') as unknown as SVGSVGElement;
  const wallImg = $<HTMLImageElement>('wallImg');
  // Zoom/Pan (FR-EDIT-10): nur Ansicht, wird nicht gespeichert
  const zoom = initZoom($('board'), (zoomed) => {
    $('vtFit').hidden = !zoomed;
  });
  let boardSize = '';

  function render(): void {
    renderOverlay(svg, store.route, {
      betaOn: store.betaOn,
      labelsOn: store.labelsOn,
      selId: store.selId,
      calibMode: store.calibMode,
      calibDraft: store.calibDraft,
      checkOn: store.checkOn,
    });
    $('emptyState').classList.toggle('hidden', store.route.holds.length > 0 || !!store.route.image);
    check.refresh();
  }

  // Undo/Redo (FR-EDIT-09): touch() legt den Zustand nach jeder
  // abgeschlossenen Änderung ab (Drag/Slider erzeugen genau einen Schritt,
  // weil touch erst am Ende der Geste kommt).
  // cloneRoute teilt den Foto-String statt ihn je Schritt zu kopieren.
  const history = new History<Route>(cloneRoute);

  function touch(): void {
    store.route.updated = Date.now();
    store.dirty = true;
    history.push(store.route);
    updateUndoUI();
    draft.changed();
    // Meta-Änderungen (z. B. Grad) rendern das Overlay nicht — das
    // Check-Sheet muss trotzdem mitziehen (M2)
    check.refresh();
  }

  function updateUndoUI(): void {
    ($('vtUndo') as HTMLButtonElement).disabled = !history.canUndo();
    ($('vtRedo') as HTMLButtonElement).disabled = !history.canRedo();
  }

  function restore(r: Route): void {
    calib?.cancel();
    store.route = r;
    store.selId = null;
    store.betaCounter = Math.max(
      0,
      ...r.holds.filter((h) => h.beta != null).map((h) => h.beta as number),
    );
    refreshMeta(app);
    applyPhoto();
    sheet.close();
    render();
    store.dirty = true;
    updateUndoUI();
  }

  function undo(): void {
    const r = history.undo();
    if (r) restore(r);
  }

  function redo(): void {
    const r = history.redo();
    if (r) restore(r);
  }

  function applyPhoto(): void {
    if (store.route.image) {
      wallImg.src = store.route.image;
      wallImg.classList.remove('hidden');
    } else {
      wallImg.classList.add('hidden');
      wallImg.removeAttribute('src');
      store.route.imgAspect = DEFAULT_ASPECT;
    }
    sizeBoard();
  }

  function sizeBoard(): void {
    const aspect = store.route.image ? store.route.imgAspect : DEFAULT_ASPECT;
    // Innenabstände der Bühne reservieren Platz für Werkzeugleiste und
    // Ansichts-Schalter (style.css) — das Brett darf nicht darunter liegen
    const stage = $('stageScroll');
    const cs = getComputedStyle(stage);
    const px = (v: string) => parseFloat(v) || 0;
    const maxH = stage.clientHeight - px(cs.paddingTop) - px(cs.paddingBottom);
    const maxW = stage.clientWidth - px(cs.paddingLeft) - px(cs.paddingRight);
    let w = Math.min(maxW, 560);
    if (w * aspect > maxH) w = maxH / aspect;
    w = Math.max(240, w);
    const board = $('board');
    board.style.width = w + 'px';
    // Abweichung vom Prototyp (dort Bug): ohne Foto sind alle Board-Kinder
    // absolut positioniert ⇒ Höhe 0, das Raster-Schema war unsichtbar
    // (verletzt FR-WALL-04). Explizite Höhe aus dem Seitenverhältnis;
    // mit Foto identisch zur natürlichen img-Höhe.
    board.style.height = Math.round(w * aspect) + 'px';
    // Neue Brettgröße (Drehen, anderes Foto) ⇒ Ausschnitt passt nicht mehr
    const next = `${board.style.width}x${board.style.height}`;
    if (next !== boardSize) zoom.reset();
    boardSize = next;
  }

  // Editor-Anbindung über schmalen Kontext (sheet/calib direkt danach erzeugt)
  const ctx: EditorContext = {
    get route() {
      return store.route;
    },
    get mode() {
      return store.calibMode ? ('calib' as const) : ('edit' as const);
    },
    calibTap: (p) => calib.tap(p),
    get selId() {
      return store.selId;
    },
    set selId(v) {
      store.selId = v;
    },
    get tool() {
      return store.tool;
    },
    set tool(v) {
      store.tool = v;
      // Beta-Modus: Sheet zu und Beta-Linie sichtbar machen, damit die
      // getippte Reihenfolge sofort ablesbar ist (FR-BETA-04)
      if (v.kind === 'beta') {
        sheet.close();
        if (!store.betaOn) {
          store.betaOn = true;
          setPressed($('vtBeta'), true);
          render();
        }
      }
      showModeHint(
        v.kind === 'beta' ? 'Griffe in Zugreihenfolge antippen · erneut tippen entfernt' : null,
      );
    },
    get betaCounter() {
      return store.betaCounter;
    },
    set betaCounter(v) {
      store.betaCounter = v;
    },
    touch,
    render,
    openSheet: (h) => sheet.open(h),
    closeSheet: () => sheet.close(),
    undoToast: (msg) => toast(msg, { label: 'Rückgängig', run: undo }),
  };
  const sheet: SheetController = initSheet(ctx);

  const app: App = {
    store,
    touch,
    render,
    applyPhoto,
    loadRoute(r: Route): void {
      calib?.cancel();
      store.route = r;
      store.selId = null;
      store.betaCounter = Math.max(
        0,
        ...r.holds.filter((h) => h.beta != null).map((h) => h.beta as number),
      );
      refreshMeta(app);
      zoom.reset();
      applyPhoto();
      sheet.close();
      render();
      store.dirty = false;
      history.reset(r);
      updateUndoUI();
      draft.discard();
    },
    markDirty(): void {
      store.dirty = true;
      draft.changed();
    },
  };
  const draft = initDraft(app);

  // Kopfzeile: Seed / Export / Speichern
  // Seed ersetzt vorhandene Griffe ohne Bestätigungsdialog — dank Undo
  // ist "Rückgängig" im Toast der schnellere und sicherere Weg.
  $('btnGen').onclick = () => {
    const r = store.route;
    const replaced = r.holds.length > 0;
    sheet.close();
    const { holds, moves } = seedHolds(r.grade, +r.angle);
    r.holds = holds;
    store.betaCounter = renumberBeta(r);
    store.betaOn = true;
    setPressed($('vtBeta'), true);
    touch();
    render();
    const msg = `Route vorgeschlagen · ${moves + 1} Züge für Font ${r.grade}`;
    if (replaced) toast(msg, { label: 'Rückgängig', run: undo });
    else toast(msg + '. Jetzt anpassen.');
  };
  $('btnExport').onclick = () => {
    downloadPNG(store.route, svg)
      .then((r) => {
        if (r === 'shared') toast('PNG geteilt ✓');
        else if (r === 'downloaded') toast('PNG exportiert ✓');
        else if (r === 'failed') toast('Export fehlgeschlagen');
      })
      .catch(() => toast('Export fehlgeschlagen'));
  };
  let saving = false;
  async function save(): Promise<void> {
    if (saving) return; // Doppeltipp/Strg+S-Wiederholung
    saving = true;
    try {
      await dbPut(cloneRoute(store.route));
      store.dirty = false;
      draft.discard();
      toast('Gespeichert ✓');
      void ensurePersistentStorage();
    } catch (err) {
      toast(storageErrorMessage(err));
    } finally {
      saving = false;
    }
  }
  $('btnSave').onclick = () => void save();

  // Undo/Redo-Buttons; Tastatur siehe attachKeyboard unten
  $('vtUndo').onclick = undo;
  $('vtFit').onclick = () => zoom.reset();
  $('vtRedo').onclick = redo;

  // View-Toggles
  $('vtBeta').onclick = (e) => {
    store.betaOn = !store.betaOn;
    setPressed(e.currentTarget as HTMLElement, store.betaOn);
    render();
  };
  $('vtLabels').onclick = (e) => {
    store.labelsOn = !store.labelsOn;
    setPressed(e.currentTarget as HTMLElement, store.labelsOn);
    render();
  };
  // Check-Ansicht (M2): Grad-Check läuft immer, Zugweiten brauchen Maßstab
  $('vtCheck').onclick = (e) => {
    store.checkOn = !store.checkOn;
    setPressed(e.currentTarget as HTMLElement, store.checkOn);
    if (store.checkOn) {
      if (cmPerUnit(store.route) == null)
        toast('Tipp: Maßstab setzen (Meta-Leiste) für Zugweiten in cm.');
      check.open();
    } else {
      check.close();
    }
    render();
  };

  // Modus-Hinweis: erklärt, was ein Tipp im Beta-Werkzeug bewirkt
  function showModeHint(text: string | null): void {
    $('modeHintText').textContent = text ?? '';
    setPanel($('modeHint'), text != null);
  }
  /** Zurück zum ersten Platzier-Werkzeug (Incut). */
  function leaveBetaMode(): void {
    $('toolbar').querySelector<HTMLButtonElement>('.tool')?.click();
  }
  $('modeHintDone').onclick = leaveBetaMode;

  // Kalibrier-Controller (ctx.calibTap/restore greifen erst zur Laufzeit zu)
  const calib: CalibController = initCalib(app);
  const check: CheckController = initCheckSheet(app);

  // Tastatur (NFR-04): Pfeile verschieben, Entf löscht, Esc schließt
  let nudgeTimer: number | undefined;
  attachKeyboard({
    undo,
    redo,
    save: () => void save(),
    select(id) {
      const h = store.route.holds.find((x) => x.id === id);
      if (!h) return;
      store.selId = h.id;
      sheet.open(h);
      highlightSel(svg, store.selId);
    },
    nudge(dx, dy) {
      const h = store.route.holds.find((x) => x.id === store.selId);
      if (!h || !sheet.isOpen()) return false;
      h.nx = Math.min(1, Math.max(0, h.nx + dx));
      h.ny = Math.min(1, Math.max(0, h.ny + dy));
      render();
      // Fokus bleibt auf dem verschobenen Griff (render ersetzt die Knoten)
      svg.querySelector<SVGElement>(`.hold-hit[data-id="${CSS.escape(h.id)}"]`)?.focus();
      // Serie von Pfeiltasten = ein Undo-Schritt
      clearTimeout(nudgeTimer);
      nudgeTimer = window.setTimeout(touch, 400);
      return true;
    },
    deleteSelected: () => sheet.isOpen() && sheet.deleteSelected(),
    zoom(dir) {
      if (dir === 0) zoom.reset();
      else zoom.zoomBy(dir > 0 ? ZOOM_STEP : 1 / ZOOM_STEP);
    },
    escape() {
      if (store.calibMode) calib.cancel();
      else if (store.tool.kind === 'beta') leaveBetaMode();
      else if (isOpen($('drawer'))) setDrawerOpen(false, $('btnLibrary'));
      else if (sheet.isOpen()) sheet.close();
      else if (store.checkOn) $('vtCheck').click();
      else return false;
      return true;
    },
  });

  // Boot
  initMeta(app);
  refreshMeta(app);
  buildToolbar($('toolbar'), ctx);
  attachPointer(svg, ctx, zoom);
  initLibrary(app);
  applyPhoto();
  render();
  history.reset(store.route);
  updateUndoUI();
  showVersion();
  void draft.restore();
  window.addEventListener('resize', sizeBoard);
  // Ungespeicherte Änderungen schützen (FR-DATA-03)
  window.addEventListener('beforeunload', (e) => {
    if (store.dirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
  return app;
}
