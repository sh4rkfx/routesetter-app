// App-Boot & State-Verdrahtung: hier laufen Modell, Engine, Editor,
// Generator und Storage zusammen. Einziger Ort mit App-weitem Zustand.
import { cmPerUnit } from '../model/calib';
import type { Route } from '../model/route';
import { blankRoute, renumberBeta } from '../model/route';
import { DEFAULT_ASPECT } from '../model/route';
import { renderOverlay } from '../render/engine';
import { downloadPNG } from '../render/export';
import type { EditorContext, Tool } from '../editor/context';
import { History } from '../editor/history';
import { attachPointer } from '../editor/pointer';
import { initSheet, type SheetController } from '../editor/sheet';
import { buildToolbar } from '../editor/tools';
import { seedHolds } from '../generator/seed';
import { dbPut } from '../storage/db';
import { ensurePersistentStorage } from '../storage/persist';
import { initCalib, type CalibController } from './calib';
import { initCheckSheet, type CheckController } from './check';
import { initLibrary } from './library';
import { initMeta, refreshMeta } from './meta';
import { toast } from './toast';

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
  loadRoute(r: Route): void;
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
  // Wichtig: structuredClone als Arrow wrappen — als unbound Referenz wirft
  // es bei Aufruf über this.clone() "Illegal invocation".
  const history = new History<Route>((r) => structuredClone(r));

  function touch(): void {
    store.route.updated = Date.now();
    store.dirty = true;
    history.push(store.route);
    updateUndoUI();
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
    const maxH = (document.querySelector('main') as HTMLElement).clientHeight - 32;
    const maxW = $('stageScroll').clientWidth - 32;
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
          $('vtBeta').dataset.on = '1';
          render();
        }
      }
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
      applyPhoto();
      sheet.close();
      render();
      store.dirty = false;
      history.reset(r);
      updateUndoUI();
    },
  };

  // Kopfzeile: Seed / Export / Speichern
  $('btnGen').onclick = () => {
    const r = store.route;
    if (r.holds.length && !confirm('Vorhandene Griffe ersetzen und neue Route vorschlagen?'))
      return;
    const { holds, moves } = seedHolds(r.grade, +r.angle);
    r.holds = holds;
    store.betaCounter = renumberBeta(r);
    store.betaOn = true;
    $('vtBeta').dataset.on = '1';
    touch();
    render();
    toast(`Route vorgeschlagen · ${moves + 1} Züge für Font ${r.grade}. Jetzt anpassen.`);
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
  $('btnSave').onclick = async () => {
    try {
      await dbPut(structuredClone(store.route));
      store.dirty = false;
      toast('Gespeichert ✓');
      void ensurePersistentStorage();
    } catch {
      toast('Speichern nicht möglich (Sandbox?). Als Bild exportieren.');
    }
  };

  // Undo/Redo: Buttons + Tastatur (Strg/Cmd+Z, +Umschalt bzw. Strg+Y)
  $('vtUndo').onclick = undo;
  $('vtRedo').onclick = redo;
  window.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    // Text-Eingaben behalten ihr natives Undo
    if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable) return;
    if (!(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    } else if (k === 'y') {
      e.preventDefault();
      redo();
    }
  });

  // View-Toggles
  $('vtBeta').onclick = (e) => {
    store.betaOn = !store.betaOn;
    (e.currentTarget as HTMLElement).dataset.on = store.betaOn ? '1' : '0';
    render();
  };
  $('vtLabels').onclick = (e) => {
    store.labelsOn = !store.labelsOn;
    (e.currentTarget as HTMLElement).dataset.on = store.labelsOn ? '1' : '0';
    render();
  };
  // Check-Ansicht (M2): Grad-Check läuft immer, Zugweiten brauchen Maßstab
  $('vtCheck').onclick = (e) => {
    store.checkOn = !store.checkOn;
    (e.currentTarget as HTMLElement).dataset.on = store.checkOn ? '1' : '0';
    if (store.checkOn) {
      if (cmPerUnit(store.route) == null)
        toast('Tipp: Maßstab setzen (Meta-Leiste) für Zugweiten in cm.');
      check.open();
    } else {
      check.close();
    }
    render();
  };

  // Kalibrier-Controller (ctx.calibTap/restore greifen erst zur Laufzeit zu)
  const calib: CalibController = initCalib(app);
  const check: CheckController = initCheckSheet(app);

  // Boot
  initMeta(app);
  refreshMeta(app);
  buildToolbar($('toolbar'), ctx);
  attachPointer(svg, ctx);
  initLibrary(app);
  applyPhoto();
  render();
  history.reset(store.route);
  updateUndoUI();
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
