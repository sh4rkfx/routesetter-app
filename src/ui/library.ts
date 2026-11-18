// Library-Drawer: gespeicherte Routen laden/löschen, neue Route (FR-DATA-01/02/03).
import type { Route } from '../model/route';
import { blankRoute, duplicateRoute } from '../model/route';
import { downloadJSON, parseRouteJSON } from '../storage/backup';
import { downloadCSV } from '../storage/csv';
import { dbDelete, dbGetAll, dbPut } from '../storage/db';
import { toast } from './toast';
import type { App } from './app';

function escapeHtml(s: string): string {
  return (s || '').replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string,
  );
}

export function initLibrary(app: App): void {
  const drawer = document.getElementById('drawer') as HTMLElement;
  const scrim = document.getElementById('scrim') as HTMLElement;
  const list = document.getElementById('rlist') as HTMLElement;

  const close = () => {
    drawer.dataset.open = '0';
    scrim.dataset.open = '0';
  };

  async function open(): Promise<void> {
    drawer.dataset.open = '1';
    scrim.dataset.open = '1';
    list.innerHTML = "<div style='color:var(--dim);padding:12px'>Lädt…</div>";
    try {
      const all = (await dbGetAll()).sort((a, b) => b.updated - a.updated);
      list.innerHTML = '';
      if (!all.length)
        list.innerHTML =
          "<div style='color:var(--dim);padding:12px'>Noch keine Routen gespeichert.</div>";
      all.forEach((r) => list.appendChild(routeItem(r)));
    } catch {
      list.innerHTML =
        "<div style='color:var(--dim);padding:12px'>Speicher hier nicht verfügbar (Vorschau-Sandbox). Nach dem Hosten funktioniert es.</div>";
    }
  }

  function routeItem(r: Route): HTMLElement {
    const d = document.createElement('div');
    d.className = 'ritem';
    const thumb = r.image
      ? `<img class="rthumb" src="${r.image}">`
      : `<div class="rthumb" style="display:flex;align-items:center;justify-content:center;color:var(--dim)">▢</div>`;
    d.innerHTML = `${thumb}<div class="t"><b>${escapeHtml(r.name)}</b><span>Font ${r.grade} · ${r.holds.length} Griffe · ${new Date(r.updated).toLocaleDateString('de-DE')}</span></div>
      <button class="dup" title="Duplizieren">⧉</button>
      <button class="del" title="Löschen">✕</button>`;
    const load = () => {
      app.loadRoute(structuredClone(r));
      close();
    };
    (d.querySelector('.t') as HTMLElement).onclick = load;
    (d.querySelector('.rthumb') as HTMLElement).onclick = load;
    // Duplizieren (FR-DATA-02): Kopie direkt in der Bibliothek anlegen
    (d.querySelector('.dup') as HTMLElement).onclick = async (e) => {
      e.stopPropagation();
      try {
        await dbPut(duplicateRoute(r));
        toast('Route dupliziert ✓');
        void open();
      } catch {
        toast('Duplizieren nicht möglich (Speicher blockiert).');
      }
    };
    (d.querySelector('.del') as HTMLElement).onclick = async (e) => {
      e.stopPropagation();
      if (confirm('Route löschen?')) {
        await dbDelete(r.id);
        void open();
      }
    };
    return d;
  }

  (document.getElementById('btnLibrary') as HTMLElement).onclick = () => void open();
  scrim.onclick = close;

  const exportToast = (kind: string) => (r: 'shared' | 'downloaded' | 'cancelled' | 'failed') => {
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
    try {
      const route = parseRouteJSON(await f.text());
      app.loadRoute(route);
      app.store.dirty = true; // noch nicht in der Bibliothek gespeichert
      close();
      toast('Route importiert — mit 💾 speichern.');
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
