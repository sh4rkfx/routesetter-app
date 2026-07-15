// PNG-Export (FR-EXP-01): SVG-Overlay serialisieren, über das (ggf.
// vorhandene) Foto auf ein Canvas zeichnen (2×), Titelzeile unten.
// Voraussetzung aus SPEC §11: keine CSS-Variablen in SVG-Attributen —
// die Engine setzt alle Farben als konkrete Hex-Werte.
import type { Route } from '../model/route';
import { NS, viewBoxOf } from './engine';

export const EXPORT_SCALE = 2;

/** Overlay klonen (ohne Auswahl-Halos) und als Standalone-SVG serialisieren. */
export function serializeOverlay(svg: SVGSVGElement): string {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.querySelectorAll('.halo').forEach((n) => n.remove());
  clone.setAttribute('xmlns', NS);
  return new XMLSerializer().serializeToString(clone);
}

export function exportFilename(route: Route): string {
  return (route.name || 'route').replace(/\s+/g, '_') + '_' + route.grade + '.png';
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error('Bild konnte nicht geladen werden'));
    img.src = src;
  });
}

/** Rastert Foto + Overlay + Titelzeile zu einem PNG-Blob. */
export async function exportPNG(
  route: Route,
  svg: SVGSVGElement,
  scale: number = EXPORT_SCALE,
): Promise<Blob> {
  const vb = viewBoxOf(route);
  const svgUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(serializeOverlay(svg));
  const cw = Math.round(vb.w * scale),
    ch = Math.round(vb.h * scale);
  const cv = document.createElement('canvas');
  cv.width = cw;
  cv.height = ch;
  const ctx = cv.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D nicht verfügbar');
  ctx.fillStyle = '#191c21';
  ctx.fillRect(0, 0, cw, ch);
  if (route.image) ctx.drawImage(await loadImage(route.image), 0, 0, cw, ch);
  ctx.drawImage(await loadImage(svgUrl), 0, 0, cw, ch);
  // Titelzeile unten (halbtransparenter Balken)
  ctx.fillStyle = 'rgba(0,0,0,.5)';
  ctx.fillRect(0, ch - 46, cw, 46);
  ctx.fillStyle = '#e9e6de';
  ctx.font = 'bold 22px -apple-system,Segoe UI,Roboto,sans-serif';
  ctx.fillText(`${route.name}  ·  Font ${route.grade}  ·  ${route.style}`, 16, ch - 16);
  return new Promise((res, rej) =>
    cv.toBlob((b) => (b ? res(b) : rej(new Error('PNG-Erzeugung fehlgeschlagen'))), 'image/png'),
  );
}

/** Export + Download-Anstoß wie im Prototyp (Anchor-Klick, URL nach 2 s freigeben). */
export async function downloadPNG(route: Route, svg: SVGSVGElement): Promise<void> {
  const blob = await exportPNG(route, svg);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = exportFilename(route);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
