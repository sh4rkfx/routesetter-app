// Check-Ergebnis-Sheet (M2): Reach-Zusammenfassung + Grad-Konsistenz-
// Hinweise + Eingabe der Referenz-Körpergröße. Öffnet mit dem
// Check-Toggle; das Griff-Sheet liegt bei Auswahl darüber.
import { DEFAULT_BODY_HEIGHT } from '../model/calib';
import { gradeFindings, reachChecks } from '../model/check';
import { holdLabel } from '../model/route';
import { CHECK_COLORS } from '../render/engine';
import { clamp } from '../util/math';
import type { App } from './app';
import { isOpen, setPanel } from '../util/panels';

export interface CheckController {
  open(): void;
  close(): void;
  /** Inhalt aktualisieren, falls offen (wird von render() aufgerufen). */
  refresh(): void;
}

/** Max. Einzelzüge in der Auffälligkeiten-Liste. */
const MAX_MOVE_ITEMS = 5;

export function initCheckSheet(app: App): CheckController {
  const sheet = document.getElementById('checkSheet') as HTMLElement;
  const tag = document.getElementById('ckTag') as HTMLElement;
  const body = document.getElementById('ckBody') as HTMLInputElement;
  const results = document.getElementById('ckResults') as HTMLElement;

  function item(text: string, color?: string, dim = false): HTMLElement {
    const d = document.createElement('div');
    d.className = 'ckitem' + (dim ? ' dim' : '');
    if (color) {
      const dot = document.createElement('span');
      dot.className = 'ckdot';
      dot.style.background = color;
      d.appendChild(dot);
    }
    d.appendChild(document.createTextNode(text));
    return d;
  }

  function refreshContent(): void {
    const r = app.store.route;
    tag.textContent = `Check · Font ${r.grade}`;
    if (document.activeElement !== body) body.value = String(r.bodyHeight ?? DEFAULT_BODY_HEIGHT);
    results.innerHTML = '';

    const checks = reachChecks(r);
    if (!checks) {
      results.appendChild(
        item('Für Zugweiten & Reach-Check: Maßstab setzen (Meta-Leiste).', undefined, true),
      );
    } else if (checks.length) {
      const wide = checks.filter((c) => c.level === 'wide');
      const morpho = checks.filter((c) => c.level === 'morpho');
      results.appendChild(
        item(
          `${checks.length} Züge · ${wide.length} weit · ${morpho.length} Morpho-Verdacht`,
          undefined,
          true,
        ),
      );
      for (const c of [...morpho, ...wide].slice(0, MAX_MOVE_ITEMS))
        results.appendChild(
          item(
            `${holdLabel(r, c.from)} → ${holdLabel(r, c.to)}: ${Math.round(c.cm)} cm`,
            CHECK_COLORS[c.level],
          ),
        );
    }

    const findings = gradeFindings(r);
    for (const f of findings) results.appendChild(item(f, CHECK_COLORS.wide));
    const reachClean = checks == null || checks.every((c) => c.level === 'ok');
    if (!findings.length && reachClean)
      results.appendChild(item(`Keine Auffälligkeiten für Font ${r.grade}.`, CHECK_COLORS.ok));
  }

  function open(): void {
    refreshContent();
    setPanel(sheet, true);
  }
  function close(): void {
    setPanel(sheet, false);
  }
  function refresh(): void {
    if (isOpen(sheet)) refreshContent();
  }

  body.onchange = () => {
    const v = clamp(Number(body.value) || DEFAULT_BODY_HEIGHT, 100, 230);
    app.store.route.bodyHeight = v;
    body.value = String(v);
    app.touch();
    app.render();
  };

  return { open, close, refresh };
}
