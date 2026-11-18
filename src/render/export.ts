// PNG-Export (FR-EXP-01): SVG-Overlay serialisieren, über das (ggf.
// vorhandene) Foto auf ein Canvas zeichnen (2×), Titelzeile unten.
// Voraussetzung aus SPEC §11: keine CSS-Variablen in SVG-Attributen —
// die Engine setzt alle Farben als konkrete Hex-Werte.
import type { Route } from '../model/route';
import { COLORS } from '../model/palette';
import { shareOrDownload, type ExportOutcome } from '../util/download';
import { safeFileStem } from '../util/filename';
import { NS, viewBoxOf } from './engine';

export const EXPORT_SCALE = 2;

/** System-Font-Stack wie in style.css (NFR-01: keine Webfonts). */
export const FONT_STACK = '-apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

/**
 * Overlay klonen (ohne Auswahl-Halos) und als Standalone-SVG serialisieren.
 * Die Labels nutzen font-family="inherit" — im Editor erben sie vom Body,
 * als eigenständig gerastertes Bild gab es nichts zu erben und der Export
 * fiel auf die Serifen-Standardschrift (Times) zurück. Daher wird die
 * Schrift hier explizit am Wurzelelement gesetzt.
 */
export function serializeOverlay(svg: SVGSVGElement): string {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.querySelectorAll('.halo').forEach((n) => n.remove());
  clone.setAttribute('xmlns', NS);
  clone.setAttribute('font-family', FONT_STACK);
  return new XMLSerializer().serializeToString(clone);
}

export function exportFilename(route: Route): string {
  return safeFileStem(route.name, route.grade) + '.png';
}

/** Höhe der Titelzeile in viewBox-Einheiten (wird mit dem Export-Faktor skaliert). */
export const FOOTER_H = 64;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error('Bild konnte nicht geladen werden'));
    img.src = src;
  });
}

/**
 * Rastert Foto + Overlay zu einem PNG-Blob; die Titelzeile hängt UNTER dem
 * Bild (früher darübergelegt — ein größerer, lesbarer Balken hätte sonst
 * Griffe nahe am Boden verdeckt).
 */
export async function exportPNG(
  route: Route,
  svg: SVGSVGElement,
  scale: number = EXPORT_SCALE,
): Promise<Blob> {
  const vb = viewBoxOf(route);
  const svgUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(serializeOverlay(svg));
  const cw = Math.round(vb.w * scale),
    ch = Math.round(vb.h * scale),
    barH = Math.round(FOOTER_H * scale);
  const cv = document.createElement('canvas');
  cv.width = cw;
  cv.height = ch + barH;
  const ctx = cv.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D nicht verfügbar');
  ctx.fillStyle = '#191c21';
  ctx.fillRect(0, 0, cw, ch + barH);
  if (route.image) ctx.drawImage(await loadImage(route.image), 0, 0, cw, ch);
  ctx.drawImage(await loadImage(svgUrl), 0, 0, cw, ch);
  drawFooter(ctx, route, cw, ch, barH, scale);
  return new Promise((res, rej) =>
    cv.toBlob((b) => (b ? res(b) : rej(new Error('PNG-Erzeugung fehlgeschlagen'))), 'image/png'),
  );
}

/**
 * Titelzeile: Farbmarke, Name (fett), Grad · Stil · Wand, rechts "Setline".
 * Maße skalieren mit dem Export-Faktor — bisher waren 22 px Schrift auf
 * einem 2600 px hohen Bild am Handy kaum lesbar.
 */
function drawFooter(
  ctx: CanvasRenderingContext2D,
  route: Route,
  cw: number,
  top: number,
  barH: number,
  scale: number,
): void {
  const u = scale; // 1 Einheit = 1 viewBox-px
  const pad = Math.round(20 * u);
  const y = top + barH / 2;
  ctx.fillStyle = '#0e1114';
  ctx.fillRect(0, top, cw, barH);
  // Farbmarke der Route
  ctx.fillStyle = (COLORS[route.color] ?? COLORS[0]!).c;
  ctx.beginPath();
  ctx.arc(pad + 9 * u, y, 9 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.textBaseline = 'middle';
  // Marke rechts
  ctx.font = `800 ${Math.round(18 * u)}px ${FONT_STACK}`;
  ctx.fillStyle = 'rgba(233,230,222,.55)';
  ctx.textAlign = 'right';
  ctx.fillText('Setline', cw - pad, y);
  const brandW = ctx.measureText('Setline').width;
  // Name + Details links, gekürzt falls zu lang
  ctx.textAlign = 'left';
  let x = pad + 26 * u;
  const maxX = cw - pad - brandW - 24 * u;
  ctx.font = `700 ${Math.round(26 * u)}px ${FONT_STACK}`;
  ctx.fillStyle = '#e9e6de';
  // Name max. ~60 % der Breite, damit Grad/Stil sichtbar bleiben
  const name = fitText(ctx, route.name || 'Unbenannt', (maxX - x) * 0.6);
  ctx.fillText(name, x, y);
  x += ctx.measureText(name).width + 14 * u;
  ctx.font = `600 ${Math.round(20 * u)}px ${FONT_STACK}`;
  ctx.fillStyle = 'rgba(233,230,222,.75)';
  const angle = +route.angle === -5 ? 'Platte' : `${route.angle}°`;
  const details = fitText(ctx, `Font ${route.grade}  ·  ${route.style}  ·  ${angle}`, maxX - x);
  if (details) ctx.fillText(details, x, y);
}

/** Text mit "…" kürzen, bis er in maxW passt. */
function fitText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (maxW <= 0) return '';
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t.length > 1 ? t + '…' : '';
}

/** Export + Teilen/Download (M5: Share-Sheet auf Touch-Geräten). */
export async function downloadPNG(route: Route, svg: SVGSVGElement): Promise<ExportOutcome> {
  const blob = await exportPNG(route, svg);
  return shareOrDownload(blob, exportFilename(route), `${route.name} · Font ${route.grade}`);
}
