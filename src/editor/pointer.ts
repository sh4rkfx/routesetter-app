// Pointer-Logik: Tippen platziert, Ziehen verschiebt, Griff antippen wählt aus
// (FR-EDIT-01/02); zwei Finger zoomen, ein Finger verschiebt die gezoomte
// Wand (FR-EDIT-10). Koordinaten via getScreenCTM().inverse() → normalisiert 0–1.
//
// Ein Tipp auf freie Fläche wirkt erst beim Loslassen: sonst setzte der
// erste Finger jeder Zoom-Geste einen Griff.
import type { Hold } from '../model/hold';
import type { Route } from '../model/route';
import { uid } from '../model/route';
import { DEFAULT_HOLD_SIZE, SHDEF } from '../model/palette';
import { viewBoxOf } from '../render/engine';
import { clamp } from '../util/math';
import { toggleBeta } from './beta';
import type { EditorContext } from './context';
import { isZoomed, panBy, pinchView, type Pt, type View } from './view';
import type { ZoomController } from './zoom';

/** Client-Koordinaten → normalisierte Board-Position (0–1). */
export function clientToNorm(
  svg: SVGSVGElement,
  route: Route,
  e: { clientX: number; clientY: number },
): { nx: number; ny: number } {
  const ctm = svg.getScreenCTM();
  if (!ctm) return { nx: 0, ny: 0 };
  // Inverse Matrix direkt anwenden (enthält auch den CSS-Zoom des Bretts)
  const m = ctm.inverse();
  const x = m.a * e.clientX + m.c * e.clientY + m.e;
  const y = m.b * e.clientX + m.d * e.clientY + m.f;
  const vb = viewBoxOf(route);
  return { nx: clamp(x / vb.w, 0, 1), ny: clamp(y / vb.h, 0, 1) };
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
  kind: 'drag';
  h: Hold;
  pointerId: number;
  /** Startpunkt des Zeigers (Client-px) für die Schwelle */
  cx: number;
  cy: number;
  /** Abstand Zeiger ↔ Griffmitte (normalisiert): Griff springt nicht unter den Finger */
  offX: number;
  offY: number;
  /** Ausgangsposition für Abbruch */
  startX: number;
  startY: number;
  moved: boolean;
}

/** Tipp, der beim Loslassen wirkt; Bewegung macht daraus (gezoomt) ein Verschieben. */
interface TapState {
  kind: 'tap';
  pointerId: number;
  cx: number;
  cy: number;
  run: (() => void) | null;
}

interface PanState {
  kind: 'pan';
  pointerId: number;
  x: number;
  y: number;
}

interface PinchState {
  kind: 'pinch';
  ids: [number, number];
  a0: Pt;
  b0: Pt;
  start: View;
  origin: Pt;
}

type Gesture = DragState | TapState | PanState | PinchState;

export function attachPointer(svg: SVGSVGElement, ctx: EditorContext, zoom?: ZoomController): void {
  let g: Gesture | null = null;
  /** Aktive Zeiger (Client-px) für Zwei-Finger-Gesten */
  const pointers = new Map<number, Pt>();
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

  function endDrag(d: DragState, commit: boolean): void {
    if (commit) {
      if (d.moved) ctx.touch();
    } else if (d.moved) {
      // Geste vom System oder durch zweiten Finger abgebrochen ⇒ Griff zurück
      d.h.nx = d.startX;
      d.h.ny = d.startY;
      scheduleRender();
    }
  }

  /** Alles, was ein Tipp auf `e` bewirken würde (läuft erst beim Loslassen). */
  function tapAction(e: PointerEvent): (() => void) | null {
    const at = { clientX: e.clientX, clientY: e.clientY };
    // Kalibrier-Modus: jeder Tap setzt einen Messpunkt (FR-WALL-06)
    if (ctx.mode === 'calib') return () => ctx.calibTap(clientToNorm(svg, ctx.route, at));
    const hit = (e.target as Element).closest('.hold-hit') as SVGElement | null;
    const tool = ctx.tool;
    if (hit) {
      // Beta-Modus: Tipp weist Reihenfolge zu / entfernt sie (FR-BETA-04)
      const h = ctx.route.holds.find((x) => x.id === hit.dataset.id);
      if (!h) return null;
      return () => {
        ctx.betaCounter = toggleBeta(ctx.route, h, ctx.betaCounter);
        ctx.touch();
        ctx.render();
      };
    }
    if (tool.kind === 'beta') return null;
    const { kind, shape } = tool;
    // Tippen auf leere Fläche: Griff/Tritt des aktiven Werkzeugs platzieren
    return () => {
      const { nx, ny } = clientToNorm(svg, ctx.route, at);
      const h: Hold = {
        id: uid(),
        kind,
        shape,
        nx,
        ny,
        size: SHDEF[shape] ?? DEFAULT_HOLD_SIZE,
        role: '',
        beta: null,
        hand: '',
      };
      ctx.route.holds.push(h);
      ctx.selId = h.id;
      ctx.touch();
      ctx.render();
      ctx.openSheet(h);
    };
  }

  function startPinch(): void {
    if (!zoom) return;
    if (g?.kind === 'drag') endDrag(g, false);
    const [first, second] = [...pointers];
    if (!first || !second) return;
    const [ia, pa] = first;
    const [ib, pb] = second;
    const o = zoom.origin();
    g = {
      kind: 'pinch',
      ids: [ia, ib],
      a0: { x: pa.x - o.x, y: pa.y - o.y },
      b0: { x: pb.x - o.x, y: pb.y - o.y },
      start: { ...zoom.view },
      origin: o,
    };
  }

  svg.addEventListener('pointerdown', (e) => {
    // Rechtsklick/Mitteltaste platzierten bisher ungewollt Griffe
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      svg.setPointerCapture(e.pointerId);
    } catch {
      // z. B. synthetische Events ohne aktiven Zeiger
    }
    if (pointers.size === 2) {
      startPinch();
      return;
    }
    if (pointers.size > 2 || g) return;

    const hit = (e.target as Element).closest('.hold-hit') as SVGElement | null;
    if (hit && ctx.mode !== 'calib' && ctx.tool.kind !== 'beta') {
      const h = ctx.route.holds.find((x) => x.id === hit.dataset.id);
      if (!h) return;
      ctx.selId = h.id;
      ctx.openSheet(h);
      const p = clientToNorm(svg, ctx.route, e);
      g = {
        kind: 'drag',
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
      highlightSel(svg, ctx.selId);
      return;
    }
    g = { kind: 'tap', pointerId: e.pointerId, cx: e.clientX, cy: e.clientY, run: tapAction(e) };
  });

  svg.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!g) return;

    if (g.kind === 'pinch') {
      const a = pointers.get(g.ids[0]);
      const b = pointers.get(g.ids[1]);
      if (!a || !b || !zoom) return;
      const o = g.origin;
      const { w, h } = zoom.size();
      zoom.set(
        pinchView(
          g.start,
          g.a0,
          g.b0,
          { x: a.x - o.x, y: a.y - o.y },
          { x: b.x - o.x, y: b.y - o.y },
          w,
          h,
        ),
      );
      return;
    }
    if (e.pointerId !== g.pointerId) return;

    if (g.kind === 'pan') {
      if (zoom) {
        const { w, h } = zoom.size();
        zoom.set(panBy(zoom.view, e.clientX - g.x, e.clientY - g.y, w, h));
      }
      g.x = e.clientX;
      g.y = e.clientY;
      return;
    }
    const far = Math.hypot(e.clientX - g.cx, e.clientY - g.cy) >= DRAG_THRESHOLD_PX;
    if (g.kind === 'tap') {
      // Ungezoomt bleibt ein verwackelter Tipp ein Tipp (wie bisher);
      // gezoomt wird daraus ein Verschieben der Wand
      if (far && zoom && isZoomed(zoom.view))
        g = { kind: 'pan', pointerId: e.pointerId, x: g.cx, y: g.cy };
      return;
    }
    if (!g.moved && !far) return; // Antippen bleibt Antippen — kein stilles Verrutschen
    g.moved = true;
    const p = clientToNorm(svg, ctx.route, e);
    g.h.nx = clamp(p.nx + g.offX, 0, 1);
    g.h.ny = clamp(p.ny + g.offY, 0, 1);
    scheduleRender();
  });

  function release(e: PointerEvent, commit: boolean): void {
    if (!pointers.delete(e.pointerId)) return;
    if (!g) return;
    if (g.kind === 'pinch') {
      // Verbleibender Finger tut bis zum Loslassen nichts (kein Griff aus Versehen)
      if (g.ids.includes(e.pointerId) && pointers.size === 0) g = null;
      return;
    }
    if (e.pointerId !== g.pointerId) return;
    const done = g;
    g = null;
    if (done.kind === 'drag') endDrag(done, commit);
    else if (done.kind === 'tap' && commit) done.run?.();
  }

  svg.addEventListener('pointerup', (e) => release(e, true));
  // iOS/Android brechen Gesten ab (Systemgeste, Anruf, Scroll-Übernahme)
  svg.addEventListener('pointercancel', (e) => release(e, false));
}
