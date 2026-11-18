// Meta-Leiste: Grad/Stil/Winkel/Name, Farb-Swatches (FR-EDIT-07) und
// Foto-Upload mit Kompression ≤1400 px, JPEG ~0.82 (FR-WALL-01/02).
import { COLORS, GRADES } from '../model/palette';
import { compressPhoto, PhotoError } from './photo';
import { toast } from './toast';
import { setPressed } from '../util/panels';
import type { App } from './app';

function must<T extends HTMLElement>(id: string): T {
  const n = document.getElementById(id);
  if (!n) throw new Error(`Element #${id} fehlt im Markup`);
  return n as T;
}

/** Grad-Optionen + Swatches (neu) aufbauen und Eingaben auf Route-Werte setzen. */
export function refreshMeta(app: App): void {
  const r = app.store.route;
  must<HTMLInputElement>('routeName').value = r.name;
  must<HTMLSelectElement>('mStyle').value = r.style;
  must<HTMLSelectElement>('mAngle').value = r.angle;
  const g = must<HTMLSelectElement>('mGrade');
  g.innerHTML = '';
  for (const x of GRADES) {
    const o = document.createElement('option');
    o.value = x;
    o.textContent = 'Font ' + x;
    g.appendChild(o);
  }
  g.value = r.grade;
  const sw = must<HTMLElement>('swatches');
  sw.innerHTML = '';
  COLORS.forEach((c, i) => {
    const b = document.createElement('button');
    b.className = 'sw';
    b.style.background = c.c;
    b.title = c.n;
    b.type = 'button';
    b.setAttribute('aria-label', `Farbe ${c.n}`);
    setPressed(b, i === r.color, 'active');
    b.onclick = () => {
      app.store.route.color = i;
      sw.querySelectorAll<HTMLElement>('.sw').forEach((s) => setPressed(s, s === b, 'active'));
      app.touch();
      app.render();
    };
    sw.appendChild(b);
  });
}

/** Change-Handler einmalig binden (Boot). */
export function initMeta(app: App): void {
  must<HTMLSelectElement>('mGrade').onchange = (e) => {
    app.store.route.grade = (e.target as HTMLSelectElement).value;
    app.touch();
  };
  must<HTMLSelectElement>('mStyle').onchange = (e) => {
    app.store.route.style = (e.target as HTMLSelectElement).value;
    app.touch();
  };
  must<HTMLSelectElement>('mAngle').onchange = (e) => {
    app.store.route.angle = (e.target as HTMLSelectElement).value;
    app.touch();
  };
  const name = must<HTMLInputElement>('routeName');
  name.oninput = () => (app.store.route.name = name.value);
  name.onchange = () => app.touch();
  initPhoto(app);
  initOverflowHint(must<HTMLElement>('meta'));
}

/** Ausblend-Verlauf rechts, solange die Meta-Leiste weiter scrollbar ist. */
function initOverflowHint(meta: HTMLElement): void {
  const update = () => {
    const more = meta.scrollLeft + meta.clientWidth < meta.scrollWidth - 4;
    meta.dataset.more = more ? '1' : '0';
  };
  meta.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
}

/** Neues/entferntes Foto ⇒ alter Maßstab bezieht sich aufs alte Bild. */
function resetCalibForNewPhoto(app: App): boolean {
  if (!app.store.route.calib) return false;
  delete app.store.route.calib;
  toast('Maßstab zurückgesetzt — er gehörte zum alten Foto. Bitte neu messen.');
  return true;
}

function initPhoto(app: App): void {
  const file = must<HTMLInputElement>('filePhoto');
  const btn = must<HTMLButtonElement>('btnPhoto');
  let busy = false;
  btn.onclick = () => file.click();
  file.onchange = async () => {
    const f = file.files?.[0];
    file.value = '';
    if (!f || busy) return;
    busy = true;
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    toast('Foto wird verarbeitet…');
    try {
      const { dataUrl, aspect } = await compressPhoto(f);
      app.store.route.image = dataUrl;
      app.store.route.imgAspect = aspect;
      const calibReset = resetCalibForNewPhoto(app);
      app.applyPhoto();
      app.touch();
      app.render();
      if (!calibReset) toast('Foto übernommen ✓');
    } catch (err) {
      toast(err instanceof PhotoError ? err.message : 'Foto konnte nicht geladen werden.');
    } finally {
      busy = false;
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
    }
  };
  // Foto entfernen ohne Griffverlust — Positionen sind normalisiert (FR-WALL-05)
  must<HTMLButtonElement>('btnClearPhoto').onclick = () => {
    if (!app.store.route.image) return;
    app.store.route.image = null;
    resetCalibForNewPhoto(app);
    app.applyPhoto();
    app.touch();
    app.render();
  };
}
