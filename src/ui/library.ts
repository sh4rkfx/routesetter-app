// Library-Drawer: gespeicherte Routen laden/löschen/duplizieren, neue Route,
// JSON-Backup und CSV (FR-DATA-01..04, FR-EXP-02).
// Sicherheit: Daten (Name, Grad, Foto) gehen ausschließlich über
// textContent/setAttribute ins DOM — nie über innerHTML (importierte
// JSON-Dateien sind nicht vertrauenswürdig).
import type { Route } from '../model/route';
import { blankRoute, duplicateRoute, viewBoxOf } from '../model/route';
import { COLORS } from '../model/palette';
import { downloadJSON, parseRouteJSON } from '../storage/backup';
import { downloadCSV } from '../storage/csv';
import { dbDelete, dbPut, loadLibrary, storageErrorMessage } from '../storage/db';
import type { ExportOutcome } from '../util/download';
import { iconSvg } from './icons';
import { setDrawerOpen } from '../util/panels';
import { toast } from './toast';
import type { App } from './app';

const SVGNS = 'http://www.w3.org/2000/svg';
/** Max. Größe einer JSON-Importdatei (Foto ≈ 0,5 MB ⇒ großzügig). */
const MAX_IMPORT_BYTES = 15 * 1024 * 1024;

function svgEl(tag: string, attrs: Record<string, string | number>): SVGElement {
  const n = document.createElementNS(SVGNS, tag);
  for (const k in attrs) n.setAttribute(k, String(attrs[k]));
  return n;
}

/** Mini-Topo als Vorschau: Foto (falls vorhanden) + Griffe in Routenfarbe. */
export function routeThumb(r: Route): SVGSVGElement {
  const vb = viewBoxOf(r);
  const svg = svgEl('svg', {
    class: 'rthumb',
    viewBox: `0 0 ${vb.w} ${vb.h}`,
    preserveAspectRatio: 'xMidYMid slice',
    'aria-hidden': 'true',
  }) as SVGSVGElement;
  svg.appendChild(svgEl('rect', { width: vb.w, height: vb.h, fill: '#191c21' }));
  if (r.image) {
    // image ist validiert (nur data:image/…;base64), siehe routeErrors
    svg.appendChild(svgEl('image', { href: r.image, width: vb.w, height: vb.h, opacity: 0.75 }));
  }
  const c = (COLORS[r.color] ?? COLORS[0]!).c;
  for (const h of r.holds) {
    const rad = Math.max(18, h.size * (vb.w / 240) * (h.kind === 'foot' ? 0.8 : 1.1));
    svg.appendChild(
      svgEl('circle', {
        cx: h.nx * vb.w,
        cy: h.ny * vb.h,
        r: rad,
        fill: c,
        'fill-opacity': h.kind === 'foot' ? 0.55 : 1,
        stroke: '#0e1114',
        'stroke-width': 8,
      }),
    );
  }
  return svg;
}

function dateLabel(ms: number): string {
  return new Date(ms).toLocaleDateString('de-DE');
}

export function initLibrary(app: App): void {
  const list = document.getElementById('rlist') as HTMLElement;
  const btnLibrary = document.getElementById('btnLibrary') as HTMLButtonElement;

  function note(text: string): HTMLElement {
    const d = document.createElement('div');
    d.className = 'rnote';
    d.textContent = text;
    return d;
  }

  const close = () => setDrawerOpen(false, btnLibrary);

  async function open(): Promise<void> {
    setDrawerOpen(true);
    list.replaceChildren(note('Lädt…'));
    try {
      const { routes, broken } = await loadLibrary();
      list.replaceChildren();
      if (!routes.length && !broken.length) {
        list.append(
          note(
            'Noch keine Routen gespeichert. Route bauen und oben mit dem Speichern-Knopf sichern.',
          ),
        );
      }
      routes.forEach((r) => list.appendChild(routeItem(r)));
      broken.forEach((b) => list.appendChild(brokenItem(b.id, b.name, b.reason)));
    } catch {
      list.replaceChildren(
        note('Speicher hier nicht verfügbar (Sandbox/Privatmodus). Routen als JSON sichern.'),
      );
    }
  }

  function iconButton(cls: string, title: string, icon: 'copy' | 'trash'): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.title = title;
    b.setAttribute('aria-label', title);
    b.innerHTML = iconSvg(icon);
    return b;
  }

  function routeItem(r: Route): HTMLElement {
    const d = document.createElement('div');
    d.className = 'ritem';

    // Ganze Fläche (Vorschau + Text) als ein Button: tastatur- und screenreader-tauglich
    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'ritem-open';
    const t = document.createElement('span');
    t.className = 't';
    const name = document.createElement('b');
    name.textContent = r.name || 'Unbenannt';
    const meta = document.createElement('span');
    const dot = document.createElement('i');
    dot.className = 'rdot';
    dot.style.background = (COLORS[r.color] ?? COLORS[0]!).c;
    meta.append(dot, `Font ${r.grade} · ${r.holds.length} Griffe · ${dateLabel(r.updated)}`);
    t.append(name, meta);
    openBtn.append(routeThumb(r), t);
    openBtn.onclick = () => {
      if (app.store.dirty && !confirm('Ungespeicherte Änderungen verwerfen?')) return;
      app.loadRoute(r);
      close();
    };

    const dup = iconButton('rbtn', 'Duplizieren', 'copy');
    dup.onclick = async () => {
      try {
        await dbPut(duplicateRoute(r));
        toast('Route dupliziert ✓');
        await open();
      } catch (err) {
        toast(storageErrorMessage(err));
      }
    };

    // Löschen ohne Bestätigungsdialog — dafür mit "Rückgängig" im Toast
    const del = iconButton('rbtn danger-ic', 'Löschen', 'trash');
    del.onclick = async () => {
      try {
        await dbDelete(r.id);
        d.remove();
        if (!list.querySelector('.ritem')) list.append(note('Keine Routen mehr gespeichert.'));
        toast(`„${r.name || 'Unbenannt'}" gelöscht`, {
          label: 'Rückgängig',
          run: () => {
            dbPut(r)
              .then(() => open())
              .catch((err: unknown) => toast(storageErrorMessage(err)));
          },
        });
      } catch (err) {
        toast(storageErrorMessage(err));
      }
    };

    d.append(openBtn, dup, del);
    return d;
  }

  function brokenItem(id: string, name: string, reason: string): HTMLElement {
    const d = document.createElement('div');
    d.className = 'ritem broken';
    const t = document.createElement('span');
    t.className = 't';
    const b = document.createElement('b');
    b.textContent = `${name} (beschädigt)`;
    const s = document.createElement('span');
    s.textContent = 'Kann nicht geladen werden.';
    s.title = reason;
    t.append(b, s);
    const del = iconButton('rbtn danger-ic', 'Beschädigten Eintrag löschen', 'trash');
    del.disabled = !id;
    del.onclick = async () => {
      if (!confirm(`Beschädigten Eintrag „${name}" endgültig löschen?`)) return;
      try {
        await dbDelete(id);
        await open();
      } catch (err) {
        toast(storageErrorMessage(err));
      }
    };
    d.append(t, del);
    return d;
  }

  btnLibrary.onclick = () => void open();
  (document.getElementById('scrim') as HTMLElement).onclick = close;

  const exportToast = (kind: string) => (r: ExportOutcome) => {
    if (r === 'shared') toast(`${kind} geteilt ✓`);
    else if (r === 'downloaded') toast(`${kind} exportiert ✓`);
    else if (r === 'failed') toast(`${kind}-Export fehlgeschlagen`);
  };
  // JSON-Backup (FR-DATA-04): aktuelle Route sichern / Datei laden
  (document.getElementById('btnExportJSON') as HTMLElement).onclick = () => {
    void downloadJSON(app.store.route).then(exportToast('JSON'));
  };
  // Griffliste (FR-EXP-02)
  (document.getElementById('btnExportCSV') as HTMLElement).onclick = () => {
    void downloadCSV(app.store.route).then(exportToast('CSV'));
  };
  const fileImport = document.getElementById('fileImportJSON') as HTMLInputElement;
  (document.getElementById('btnImportJSON') as HTMLElement).onclick = () => {
    if (app.store.dirty && !confirm('Ungespeicherte Änderungen verwerfen?')) return;
    fileImport.click();
  };
  fileImport.onchange = async () => {
    const f = fileImport.files?.[0];
    fileImport.value = '';
    if (!f) return;
    if (f.size > MAX_IMPORT_BYTES) {
      toast('Import abgelehnt: Datei ist größer als 15 MB.');
      return;
    }
    try {
      const route = parseRouteJSON(await f.text());
      app.loadRoute(route);
      app.store.dirty = true; // noch nicht in der Bibliothek gespeichert
      close();
      toast('Route importiert — zum Behalten speichern.');
    } catch (err) {
      toast('Import fehlgeschlagen: ' + (err instanceof Error ? err.message : 'unbekannt'));
    }
  };
  (document.getElementById('btnNew') as HTMLElement).onclick = () => {
    if (app.store.dirty && !confirm('Ungespeicherte Änderungen verwerfen?')) return;
    app.loadRoute(blankRoute());
    close();
    toast('Neue Route');
  };
}
