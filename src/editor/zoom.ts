// Zoom-Controller (FR-EDIT-10): wendet die Ansicht als CSS-Transform auf das
// Brett an und bedient Mausrad/Trackpad. Gesten mit Fingern: pointer.ts.
// getScreenCTM() berücksichtigt CSS-Transforms, daher landen Taps und
// gezogene Griffe auch gezoomt an der richtigen Stelle.
import { IDENTITY, clampView, isZoomed, panBy, zoomAt, type Pt, type View } from './view';

export interface ZoomController {
  readonly view: View;
  /** Ansicht setzen (wird begrenzt). */
  set(v: View): void;
  reset(): void;
  /** Um `factor` zoomen, um den Client-Punkt oder die Brett-Mitte. */
  zoomBy(factor: number, at?: { clientX: number; clientY: number }): void;
  /** Ecke des ungezoomten Bretts in Client-px. */
  origin(): Pt;
  /** Ungezoomte Brett-Größe in CSS-px. */
  size(): { w: number; h: number };
}

/** Faktor je Taste/Klick. */
export const ZOOM_STEP = 1.5;

export function initZoom(
  board: HTMLElement,
  onChange: (zoomed: boolean) => void = () => {},
): ZoomController {
  let view: View = { ...IDENTITY };

  const size = () => ({ w: board.offsetWidth, h: board.offsetHeight });

  function apply(): void {
    board.style.transform = isZoomed(view)
      ? `translate(${view.tx}px, ${view.ty}px) scale(${view.s})`
      : '';
    board.dataset.zoomed = isZoomed(view) ? '1' : '0';
    onChange(isZoomed(view));
  }

  const ctl: ZoomController = {
    get view() {
      return view;
    },
    set(v) {
      const { w, h } = size();
      view = clampView(v, w, h);
      apply();
    },
    reset() {
      view = { ...IDENTITY };
      apply();
    },
    origin() {
      // Ursprung oben links: die linke obere Ecke wandert nur um (tx, ty)
      const r = board.getBoundingClientRect();
      return { x: r.left - view.tx, y: r.top - view.ty };
    },
    size,
    zoomBy(factor, at) {
      const { w, h } = size();
      const o = ctl.origin();
      // Ohne Zeiger: Mitte des sichtbaren Rahmens
      const q = at ? { x: at.clientX - o.x, y: at.clientY - o.y } : { x: w / 2, y: h / 2 };
      view = zoomAt(view, factor, q, w, h);
      apply();
    },
  };

  // Trackpad-Spreizen kommt in Chrome/Safari als wheel mit ctrlKey.
  // Mausrad mit Strg/⌘ zoomt, ohne Taste verschiebt es die gezoomte Wand.
  board.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
        ctl.zoomBy(Math.exp(-dy * 0.01), e);
      } else if (isZoomed(view)) {
        e.preventDefault();
        const { w, h } = size();
        view = panBy(view, -e.deltaX, -e.deltaY, w, h);
        apply();
      }
    },
    { passive: false },
  );

  apply();
  return ctl;
}
