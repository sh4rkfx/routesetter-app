// Smoke-Test der App-Verdrahtung: boot() gegen das echte index.html-Markup.
// Fängt Wiring-Fehler, die reine Unit-Tests nicht sehen (z. B. unbound
// structuredClone in der History — "Illegal invocation").
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import 'fake-indexeddb/auto';
import { boot } from '../src/ui/app';

function loadMarkup(): void {
  const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
  const body = html
    .replace(/[\s\S]*<body>/, '')
    .replace(/<\/body>[\s\S]*/, '')
    .replace(/<script[\s\S]*?<\/script>/g, '');
  document.body.innerHTML = body;
}

describe('App-Boot (Verdrahtung)', () => {
  beforeEach(loadMarkup);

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
    document
      .querySelector(`.hold-hit[data-id="${target.id}"]`)!
      .dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    expect(target.beta).toBeNull();
    expect(app.store.route.holds.filter((h) => h.beta != null)).toHaveLength(before - 1);
    // Leere Fläche platziert im Beta-Modus nichts
    const count = app.store.route.holds.length;
    document
      .getElementById('overlay')!
      .dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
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
