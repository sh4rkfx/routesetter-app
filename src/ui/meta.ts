// Meta-Leiste: Grad/Stil/Winkel/Name, Farb-Swatches (FR-EDIT-07) und
// Foto-Upload mit Kompression ≤1400 px, JPEG ~0.82 (FR-WALL-01/02).
import { COLORS, GRADES } from '../model/palette';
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
    b.dataset.active = i === r.color ? '1' : '0';
    b.onclick = () => {
      app.store.route.color = i;
      sw.querySelectorAll<HTMLElement>('.sw').forEach((s) => (s.dataset.active = '0'));
      b.dataset.active = '1';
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
}

const MAX_EDGE = 1400;
const JPEG_QUALITY = 0.82;

function initPhoto(app: App): void {
  const file = must<HTMLInputElement>('filePhoto');
  must<HTMLButtonElement>('btnPhoto').onclick = () => file.click();
  file.onchange = () => {
    const f = file.files?.[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      const img = new Image();
      img.onload = () => {
        const sc = Math.min(1, MAX_EDGE / Math.max(img.width, img.height));
        const cw = Math.round(img.width * sc),
          ch = Math.round(img.height * sc);
        const cv = document.createElement('canvas');
        cv.width = cw;
        cv.height = ch;
        cv.getContext('2d')?.drawImage(img, 0, 0, cw, ch);
        app.store.route.image = cv.toDataURL('image/jpeg', JPEG_QUALITY);
        app.store.route.imgAspect = ch / cw;
        app.applyPhoto();
        app.touch();
        app.render();
      };
      img.src = rd.result as string;
    };
    rd.readAsDataURL(f);
    file.value = '';
  };
  // Foto entfernen ohne Griffverlust — Positionen sind normalisiert (FR-WALL-05)
  must<HTMLButtonElement>('btnClearPhoto').onclick = () => {
    app.store.route.image = null;
    app.applyPhoto();
    app.touch();
    app.render();
  };
}
