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

export function attachPointer(svg: SVGSVGElement, ctx: EditorContext): void {
  let drag: { h: Hold; moved: boolean } | null = null;

  svg.addEventListener('pointerdown', (e) => {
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
      drag = { h, moved: false };
      svg.setPointerCapture(e.pointerId);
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
        size: SHDEF[ctx.tool.shape] ?? DEFAULT_HOLD_SIZE,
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
    if (!drag) return;
    const { nx, ny } = clientToNorm(svg, ctx.route, e);
    if (Math.abs(nx - drag.h.nx) > 0.002 || Math.abs(ny - drag.h.ny) > 0.002) drag.moved = true;
    drag.h.nx = nx;
    drag.h.ny = ny;
    ctx.render();
    highlightSel(svg, ctx.selId);
  });

  svg.addEventListener('pointerup', () => {
    if (drag) {
      if (drag.moved) ctx.touch();
      drag = null;
    }
  });
}
