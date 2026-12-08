// Smoke-Test der App-Verdrahtung: boot() gegen das echte index.html-Markup.
// Fängt Wiring-Fehler, die reine Unit-Tests nicht sehen (z. B. unbound
// structuredClone in der History — "Illegal invocation").
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { boot } from '../src/ui/app';
import { closeDB, dbPut, draftGet, draftPut } from '../src/storage/db';
import { feingewicht } from './fixtures/feingewicht';

function loadMarkup(): void {
  const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
  const body = html
    .replace(/[\s\S]*<body>/, '')
    .replace(/<\/body>[\s\S]*/, '')
    .replace(/<script[\s\S]*?<\/script>/g, '');
  document.body.innerHTML = body;
}

/** Frische DB + Markup: Entwürfe dürfen nicht zwischen Tests durchsickern. */
function fresh(): void {
  closeDB();
  globalThis.indexedDB = new IDBFactory();
  loadMarkup();
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const key = (k: string, o: KeyboardEventInit = {}) =>
  window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...o }));
/** Zeiger-Ereignis (Touch) mit eigener Kennung, damit zwei Finger möglich sind. */
const ptr = (el: Element, type: string, id = 1, x = 10, y = 10) =>
  el.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      pointerId: id,
      pointerType: 'touch',
      isPrimary: id === 1,
      clientX: x,
      clientY: y,
    }),
  );
const tap = (el: Element, id = 1) => {
  ptr(el, 'pointerdown', id);
  ptr(el, 'pointerup', id);
};
const tick = () => new Promise((r) => setTimeout(r, 0));
/** Wartet, bis IndexedDB-Transaktionen (fake-indexeddb: Macrotasks) durch sind. */
async function settle(n = 20): Promise<void> {
  for (let i = 0; i < n; i++) await tick();
}

describe('App-Boot (Verdrahtung)', () => {
  beforeEach(fresh);

  it('boot() wirft nicht und rendert den Leerzustand', () => {
    const app = boot();
    expect(app.store.route.holds).toHaveLength(0);
    // 7 Platzier-Werkzeuge + Beta-Modus (FR-BETA-04)
    expect(document.querySelectorAll('#toolbar .tool')).toHaveLength(8);
    expect(document.querySelectorAll('#swatches .sw')).toHaveLength(8);
    expect((document.getElementById('vtUndo') as HTMLButtonElement).disabled).toBe(true);
  });

  it('Seed → Undo → Redo über die echten Buttons (FR-EDIT-09)', () => {
    const app = boot();
    (document.getElementById('btnGen') as HTMLButtonElement).click();
    const seeded = app.store.route.holds.length;
    expect(seeded).toBeGreaterThan(5);
    expect(document.querySelectorAll('.hold-hit').length).toBe(seeded);

    const undoBtn = document.getElementById('vtUndo') as HTMLButtonElement;
    const redoBtn = document.getElementById('vtRedo') as HTMLButtonElement;
    expect(undoBtn.disabled).toBe(false);

    undoBtn.click();
    expect(app.store.route.holds).toHaveLength(0);
    expect(document.querySelectorAll('.hold-hit')).toHaveLength(0);
    expect(undoBtn.disabled).toBe(true);
    expect(redoBtn.disabled).toBe(false);

    redoBtn.click();
    expect(app.store.route.holds).toHaveLength(seeded);
    expect(document.querySelectorAll('.hold-hit').length).toBe(seeded);
    expect(redoBtn.disabled).toBe(true);
  });

  it('Beta-Werkzeug: aktiviert Beta-Ansicht, Tipp auf Griff toggelt Reihenfolge (FR-BETA-04)', () => {
    const app = boot();
    (document.getElementById('btnGen') as HTMLButtonElement).click();
    const betaTool = document.querySelector<HTMLButtonElement>('#toolbar .tool[data-kind="beta"]');
    expect(betaTool).not.toBeNull();
    betaTool!.click();
    expect(app.store.tool.kind).toBe('beta');
    expect(app.store.betaOn).toBe(true);

    const target = app.store.route.holds.find((h) => h.beta === 1)!;
    const before = app.store.route.holds.filter((h) => h.beta != null).length;
    tap(document.querySelector(`.hold-hit[data-id="${target.id}"]`)!);
    expect(target.beta).toBeNull();
    expect(app.store.route.holds.filter((h) => h.beta != null)).toHaveLength(before - 1);
    // Leere Fläche platziert im Beta-Modus nichts
    const count = app.store.route.holds.length;
    tap(document.getElementById('overlay')!);
    expect(app.store.route.holds).toHaveLength(count);
  });

  it('Kalibrier-Flow: Maßstab setzen und entfernen (FR-WALL-06)', () => {
    const app = boot();
    (document.getElementById('btnCalib') as HTMLButtonElement).click();
    const bar = document.getElementById('calibBar') as HTMLElement;
    expect(bar.dataset.open).toBe('1');
    expect(app.store.calibMode).toBe(true);

    // zwei Messpunkte (im Browser via Tap; hier direkt in den Store)
    app.store.calibDraft = [
      { nx: 0.2, ny: 0.5 },
      { nx: 0.7, ny: 0.5 },
    ];
    const cm = document.getElementById('calibCm') as HTMLInputElement;
    cm.value = '150';
    cm.dispatchEvent(new Event('input'));
    const apply = document.getElementById('calibApply') as HTMLButtonElement;
    expect(apply.disabled).toBe(false);
    apply.click();
    expect(app.store.route.calib).toEqual({ ax: 0.2, ay: 0.5, bx: 0.7, by: 0.5, cm: 150 });
    expect(app.store.calibMode).toBe(false);
    expect(document.querySelector('#overlay .scalebar')).not.toBeNull();

    // Entfernen (und Undo bringt den Maßstab zurück)
    (document.getElementById('btnCalib') as HTMLButtonElement).click();
    (document.getElementById('calibRemove') as HTMLButtonElement).click();
    expect(app.store.route.calib).toBeUndefined();
    expect(document.querySelector('#overlay .scalebar')).toBeNull();
    (document.getElementById('vtUndo') as HTMLButtonElement).click();
    expect(app.store.route.calib?.cm).toBe(150);
  });

  it('Check-Toggle öffnet Ergebnis-Sheet; Körpergröße wird übernommen (M2)', () => {
    const app = boot();
    (document.getElementById('btnGen') as HTMLButtonElement).click();
    const vt = document.getElementById('vtCheck') as HTMLButtonElement;
    const sheet = document.getElementById('checkSheet') as HTMLElement;
    vt.click();
    expect(app.store.checkOn).toBe(true);
    expect(sheet.dataset.open).toBe('1');
    // ohne Maßstab: Hinweis statt Zugweiten
    expect(sheet.textContent).toContain('Maßstab setzen');

    const body = document.getElementById('ckBody') as HTMLInputElement;
    body.value = '190';
    body.dispatchEvent(new Event('change'));
    expect(app.store.route.bodyHeight).toBe(190);

    vt.click();
    expect(app.store.checkOn).toBe(false);
    expect(sheet.dataset.open).toBe('0');
  });

  it('Undo stellt auch Meta-Änderungen wieder her', () => {
    const app = boot();
    const grade = document.getElementById('mGrade') as HTMLSelectElement;
    grade.value = '7a';
    grade.dispatchEvent(new Event('change'));
    expect(app.store.route.grade).toBe('7a');
    (document.getElementById('vtUndo') as HTMLButtonElement).click();
    expect(app.store.route.grade).toBe('6a');
    expect(grade.value).toBe('6a');
  });
});

describe('Robustheit & Bedienung (Update 11/2026)', () => {
  beforeEach(fresh);

  it('Seed über vorhandene Griffe: kein Dialog, dafür "Rückgängig" im Toast', () => {
    const app = boot();
    $('btnGen').click();
    const first = app.store.route.holds.map((h) => h.id);
    $('btnGen').click(); // ersetzt — früher mit confirm()
    const action = document.querySelector<HTMLButtonElement>('#toast .toast-action');
    expect(action?.textContent).toBe('Rückgängig');
    action!.click();
    expect(app.store.route.holds.map((h) => h.id)).toEqual(first);
  });

  it('Tastatur: Enter wählt, Pfeile verschieben, Esc schließt, Entf löscht mit Rückgängig', async () => {
    const app = boot();
    $('btnGen').click();
    const h = app.store.route.holds[0]!;
    const g = document.querySelector<SVGElement>(`.hold-hit[data-id="${h.id}"]`)!;
    expect(g.getAttribute('role')).toBe('button');
    expect(g.getAttribute('aria-label')).toMatch(/^H1: Griff/);
    g.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(app.store.selId).toBe(h.id);
    expect($('sheet').dataset.open).toBe('1');

    const x0 = h.nx;
    key('ArrowRight');
    key('ArrowRight', { shiftKey: true });
    expect(h.nx).toBeCloseTo(x0 + 0.005 + 0.025, 5);

    key('Escape');
    expect($('sheet').dataset.open).toBe('0');
    expect($('sheet').inert).toBe(true); // geschlossenes Panel nicht mehr per Tab erreichbar

    // render() ersetzt die Knoten — den aktuellen Griff neu abfragen
    document
      .querySelector(`.hold-hit[data-id="${h.id}"]`)!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    const n = app.store.route.holds.length;
    key('Delete');
    expect(app.store.route.holds).toHaveLength(n - 1);
    document.querySelector<HTMLButtonElement>('#toast .toast-action')!.click();
    expect(app.store.route.holds).toHaveLength(n);
    await settle();
  });

  it('Pfeiltasten in Textfeldern bewegen keine Griffe', () => {
    const app = boot();
    $('btnGen').click();
    const h = app.store.route.holds[0]!;
    app.store.selId = h.id;
    const x0 = h.nx;
    $('routeName').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    );
    expect(h.nx).toBe(x0);
  });

  it('Strg+S speichert; danach ist die Route nicht mehr "dirty"', async () => {
    const app = boot();
    $('btnGen').click();
    expect(app.store.dirty).toBe(true);
    key('s', { ctrlKey: true });
    await settle();
    expect(app.store.dirty).toBe(false);
  });

  it('Entwurf überlebt einen App-Kill und wird beim Start wiederhergestellt', async () => {
    boot();
    $('btnGen').click();
    $<HTMLInputElement>('routeName').value = 'Halle Nord';
    $('routeName').dispatchEvent(new Event('input'));
    $('routeName').dispatchEvent(new Event('change'));
    // App geht in den Hintergrund (iOS beendet sie danach ohne beforeunload)
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('pagehide'));
    await settle();
    expect((await draftGet())?.route.name).toBe('Halle Nord');

    loadMarkup(); // "Neustart": frisches Markup, gleiche DB
    const app2 = boot();
    await settle();
    expect(app2.store.route.name).toBe('Halle Nord');
    expect(app2.store.dirty).toBe(true);
    expect($('toast').textContent).toContain('wiederhergestellt');
  });

  it('Speichern verwirft den Entwurf', async () => {
    await draftPut(feingewicht());
    const app = boot();
    await settle();
    expect(app.store.route.name).toBe('Feingewicht');
    $('btnSave').click();
    await settle();
    expect(await draftGet()).toBeNull();
  });

  it('Bibliothek rendert Namen als Text (kein HTML) und zeigt Griff-Vorschau', async () => {
    const r = feingewicht();
    r.name = '<img src=x onerror="window.__pwned=1">';
    await dbPut(r);
    boot();
    $('btnLibrary').click();
    await settle();
    const item = document.querySelector('.ritem')!;
    expect(item.querySelector('b')!.textContent).toBe(r.name);
    expect(item.querySelector('img')).toBeNull();
    expect((window as { __pwned?: number }).__pwned).toBeUndefined();
    // Vorschau: ein Kreis pro Griff
    expect(item.querySelectorAll('svg.rthumb circle')).toHaveLength(r.holds.length);
    expect($('drawer').inert).toBe(false);
  });

  it('Löschen in der Bibliothek ohne Dialog, mit Rückgängig', async () => {
    await dbPut(feingewicht());
    boot();
    $('btnLibrary').click();
    await settle();
    document.querySelector<HTMLButtonElement>('.ritem .danger-ic')!.click();
    await settle();
    expect(document.querySelector('.ritem')).toBeNull();
    document.querySelector<HTMLButtonElement>('#toast .toast-action')!.click();
    await settle();
    expect(document.querySelectorAll('.ritem')).toHaveLength(1);
  });
});

describe('Zoomen und Verschieben (FR-EDIT-10)', () => {
  beforeEach(fresh);

  it('Griff erscheint erst beim Loslassen, nicht beim Aufsetzen', () => {
    const app = boot();
    const svg = $('overlay');
    ptr(svg, 'pointerdown');
    expect(app.store.route.holds).toHaveLength(0);
    ptr(svg, 'pointerup');
    expect(app.store.route.holds).toHaveLength(1);
    expect($('sheet').dataset.open).toBe('1');
  });

  it('abgebrochene Geste setzt keinen Griff', () => {
    const app = boot();
    const svg = $('overlay');
    ptr(svg, 'pointerdown');
    ptr(svg, 'pointercancel');
    expect(app.store.route.holds).toHaveLength(0);
  });

  it('zweiter Finger macht aus dem Tipp eine Zoom-Geste', () => {
    const app = boot();
    const svg = $('overlay');
    ptr(svg, 'pointerdown', 1, 100, 100);
    ptr(svg, 'pointerdown', 2, 120, 100);
    ptr(svg, 'pointermove', 2, 160, 100);
    ptr(svg, 'pointerup', 2, 160, 100);
    ptr(svg, 'pointerup', 1, 100, 100);
    expect(app.store.route.holds).toHaveLength(0);
    expect($('board').style.transform).toContain('scale(3)');
    expect($('vtFit').hidden).toBe(false);
    // „Ganze Wand“ setzt zurück
    $('vtFit').click();
    expect($('board').style.transform).toBe('');
    expect($('vtFit').hidden).toBe(true);
  });

  it('zweiter Finger beim Griffziehen bricht das Ziehen ab', () => {
    const app = boot();
    ($('btnGen') as HTMLButtonElement).click();
    const h = app.store.route.holds[0]!;
    const start = { nx: h.nx, ny: h.ny };
    const hit = document.querySelector(`.hold-hit[data-id="${h.id}"]`)!;
    ptr(hit, 'pointerdown', 1, 100, 100);
    ptr(hit, 'pointermove', 1, 140, 140);
    ptr(hit, 'pointerdown', 2, 200, 200);
    ptr(hit, 'pointerup', 2);
    ptr(hit, 'pointerup', 1);
    expect({ nx: h.nx, ny: h.ny }).toEqual(start);
    // Kein Undo-Schritt fürs abgebrochene Ziehen: ein Rückgängig nimmt den Seed zurück
    ($('vtUndo') as HTMLButtonElement).click();
    expect(app.store.route.holds).toHaveLength(0);
  });

  it('Tasten + − 0 zoomen und setzen zurück', () => {
    boot();
    key('+');
    expect($('board').style.transform).toContain('scale(1.5)');
    key('-');
    expect($('board').style.transform).toBe('');
    key('+');
    key('0');
    expect($('board').style.transform).toBe('');
  });

  it('neue Route setzt die Ansicht zurück', () => {
    const app = boot();
    key('+');
    app.loadRoute(feingewicht());
    expect($('board').style.transform).toBe('');
  });
});
