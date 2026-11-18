// Pointer-Logik: Tippen platziert, Ziehen verschiebt, Griff antippen wählt aus
// (FR-EDIT-01/02). Koordinaten via getScreenCTM().inverse() → normalisiert 0–1.
import type { Hold } from '../model/hold';
import type { Route } from '../model/route';
import { uid } from '../model/route';
import { DEFAULT_HOLD_SIZE, SHDEF } from '../model/palette';
import { viewBoxOf } from '../render/engine';
import { clamp } from '../util/math';
import { toggleBeta } from './beta';
import type { EditorContext } from './context';

/** Client-Koordinaten → normalisierte Board-Position (0–1). */
export function clientToNorm(
  svg: SVGSVGElement,
  route: Route,
  e: { clientX: number; clientY: number },
): { nx: number; ny: number } {
  const pt = svg.createSVGPoint();
  pt.x = e.clientX;
  pt.y = e.clientY;
  const m = svg.getScreenCTM();
  if (!m) return { nx: 0, ny: 0 };
  const p = pt.matrixTransform(m.inverse());
  const vb = viewBoxOf(route);
  return { nx: clamp(p.x / vb.w, 0, 1), ny: clamp(p.y / vb.h, 0, 1) };
}

/** Auswahl-Halo aktualisieren, ohne das Overlay neu zu zeichnen. */
export function highlightSel(svg: SVGSVGElement, selId: string | null): void {
  svg.querySelectorAll<SVGElement>('.hold-hit').forEach((n) => {
    n.dataset.sel = n.dataset.id === selId ? '1' : '0';
  });
}

/** Ab dieser Fingerbewegung (CSS-px) wird aus einem Tippen ein Ziehen. */
export const DRAG_THRESHOLD_PX = 6;

interface DragState {
  h: Hold;
  pointerId: number;
  /** Startpunkt des Zeigers (Client-px) für die Schwelle */
  cx: number;
  cy: number;
  /** Abstand Zeiger ↔ Griffmitte (normalisiert): Griff springt nicht unter den Finger */
  offX: number;
  offY: number;
  /** Ausgangsposition für pointercancel */
  startX: number;
  startY: number;
  moved: boolean;
}

export function attachPointer(svg: SVGSVGElement, ctx: EditorContext): void {
  let drag: DragState | null = null;
  let frame = 0;

  // Rendern pro Frame bündeln — pointermove feuert auf 120-Hz-Displays
  // deutlich öfter als nötig (NFR-02)
  function scheduleRender(): void {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      ctx.render();
      highlightSel(svg, ctx.selId);
    });
  }

  function endDrag(commit: boolean): void {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (commit) {
      if (d.moved) ctx.touch();
    } else if (d.moved) {
      // Geste vom System abgebrochen ⇒ Griff zurück an den Start
      d.h.nx = d.startX;
      d.h.ny = d.startY;
      scheduleRender();
    }
  }

  svg.addEventListener('pointerdown', (e) => {
    // Nur Hauptzeiger/linke Maustaste: zweiter Finger oder Rechtsklick
    // platzierten bisher ungewollt Griffe
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    // Kalibrier-Modus: jeder Tap setzt einen Messpunkt (FR-WALL-06)
    if (ctx.mode === 'calib') {
      ctx.calibTap(clientToNorm(svg, ctx.route, e));
      return;
    }
    const hit = (e.target as Element).closest('.hold-hit') as SVGElement | null;
    if (hit) {
      const h = ctx.route.holds.find((x) => x.id === hit.dataset.id);
      if (!h) return;
      // Beta-Modus: Tipp weist Reihenfolge zu / entfernt sie (FR-BETA-04);
      // kein Sheet, kein Drag — Positionen bleiben unangetastet
      if (ctx.tool.kind === 'beta') {
        ctx.betaCounter = toggleBeta(ctx.route, h, ctx.betaCounter);
        ctx.touch();
        ctx.render();
        return;
      }
      ctx.selId = h.id;
      ctx.openSheet(h);
      const p = clientToNorm(svg, ctx.route, e);
      drag = {
        h,
        pointerId: e.pointerId,
        cx: e.clientX,
        cy: e.clientY,
        offX: h.nx - p.nx,
        offY: h.ny - p.ny,
        startX: h.nx,
        startY: h.ny,
        moved: false,
      };
      try {
        svg.setPointerCapture(e.pointerId);
      } catch {
        // z. B. synthetische Events ohne aktiven Zeiger
      }
      highlightSel(svg, ctx.selId);
    } else {
      // Tippen auf leere Fläche: Griff/Tritt des aktiven Werkzeugs platzieren
      const tool = ctx.tool;
      if (tool.kind === 'beta') return;
      const { nx, ny } = clientToNorm(svg, ctx.route, e);
      const h: Hold = {
        id: uid(),
        kind: tool.kind,
        shape: tool.shape,
        nx,
        ny,
        size: SHDEF[tool.shape] ?? DEFAULT_HOLD_SIZE,
        role: '',
        beta: null,
        hand: '',
      };
      ctx.route.holds.push(h);
      ctx.selId = h.id;
      ctx.touch();
      ctx.render();
      ctx.openSheet(h);
    }
  });

  svg.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy) < DRAG_THRESHOLD_PX)
      return; // Antippen bleibt Antippen — kein stilles Verrutschen
    drag.moved = true;
    const p = clientToNorm(svg, ctx.route, e);
    drag.h.nx = clamp(p.nx + drag.offX, 0, 1);
    drag.h.ny = clamp(p.ny + drag.offY, 0, 1);
    scheduleRender();
  });

  svg.addEventListener('pointerup', (e) => {
    if (drag && e.pointerId === drag.pointerId) endDrag(true);
  });
  // iOS/Android brechen Gesten ab (Systemgeste, Anruf, Scroll-Übernahme)
  svg.addEventListener('pointercancel', (e) => {
    if (drag && e.pointerId === drag.pointerId) endDrag(false);
  });
}
