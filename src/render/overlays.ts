// Zusatzebenen über dem Topo (M2): Check-Linien mit cm, Maßstabsbalken,
// Kalibrier-Punkte. Konkrete Farben, damit sie im PNG-Export erscheinen.
import type { Route } from '../model/route';
import { cmPerUnit } from '../model/calib';
import { reachChecks } from '../model/check';
import { el, INK_DARK } from './svg';

/** Farben je Reach-Level — konkret, Export-sicher. */
export const CHECK_COLORS = { ok: '#c9cfd8', wide: '#f2c023', morpho: '#ff556e' } as const;

export function drawChecks(svg: SVGSVGElement, route: Route, vb: { w: number; h: number }): void {
  const checks = reachChecks(route);
  if (!checks) return;
  const g = el('g', { class: 'checks' });
  for (const c of checks) {
    const x1 = c.from.nx * vb.w,
      y1 = c.from.ny * vb.h,
      x2 = c.to.nx * vb.w,
      y2 = c.to.ny * vb.h;
    const col = CHECK_COLORS[c.level];
    g.appendChild(
      el('line', {
        x1,
        y1,
        x2,
        y2,
        stroke: col,
        'stroke-width': c.level === 'ok' ? 2 : 3,
        'stroke-dasharray': '4 7',
        opacity: c.level === 'ok' ? 0.35 : 0.7,
      }),
    );
    const t = el('text', {
      x: (x1 + x2) / 2,
      y: (y1 + y2) / 2 - 8,
      'font-size': 19,
      'font-weight': 800,
      fill: col,
      stroke: INK_DARK,
      'stroke-width': 4,
      'paint-order': 'stroke',
      'text-anchor': 'middle',
      'font-family': 'inherit',
    });
    t.textContent = `${Math.round(c.cm)} cm`;
    g.appendChild(t);
  }
  svg.appendChild(g);
}

/** "Schöne" Balkenlänge: rund, nahe 20 % der Board-Breite. */
export function pickScaleCm(k: number, vbWidth: number): number {
  const target = vbWidth * 0.2 * k;
  const nice = [5, 10, 15, 20, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500];
  let best = nice[0]!;
  for (const n of nice) if (Math.abs(n - target) < Math.abs(best - target)) best = n;
  return best;
}

export function drawScaleBar(svg: SVGSVGElement, route: Route, vb: { w: number; h: number }): void {
  const k = cmPerUnit(route);
  if (k == null) return;
  const cm = pickScaleCm(k, vb.w);
  const len = cm / k;
  const x = 25,
    y = vb.h - 25;
  const g = el('g', { class: 'scalebar' });
  g.appendChild(
    el('rect', {
      x: x - 8,
      y: y - 34,
      width: len + 16,
      height: 44,
      rx: 8,
      fill: INK_DARK,
      'fill-opacity': 0.55,
    }),
  );
  g.appendChild(
    el('line', {
      x1: x,
      y1: y,
      x2: x + len,
      y2: y,
      stroke: '#fff',
      'stroke-width': 3,
      'stroke-linecap': 'round',
    }),
  );
  g.appendChild(
    el('line', {
      x1: x,
      y1: y - 7,
      x2: x,
      y2: y + 7,
      stroke: '#fff',
      'stroke-width': 3,
      'stroke-linecap': 'round',
    }),
  );
  g.appendChild(
    el('line', {
      x1: x + len,
      y1: y - 7,
      x2: x + len,
      y2: y + 7,
      stroke: '#fff',
      'stroke-width': 3,
      'stroke-linecap': 'round',
    }),
  );
  const t = el('text', {
    x: x + len / 2,
    y: y - 12,
    'font-size': 20,
    'font-weight': 800,
    fill: '#fff',
    stroke: INK_DARK,
    'stroke-width': 4,
    'paint-order': 'stroke',
    'text-anchor': 'middle',
    'font-family': 'inherit',
  });
  t.textContent = `${cm} cm`;
  g.appendChild(t);
  svg.appendChild(g);
}

export function drawCalibDraft(
  svg: SVGSVGElement,
  pts: { nx: number; ny: number }[],
  vb: { w: number; h: number },
): void {
  const g = el('g', { class: 'calibdraft' });
  const P = pts.map((p) => [p.nx * vb.w, p.ny * vb.h] as const);
  if (P.length === 2) {
    const [a, b] = [P[0]!, P[1]!];
    g.appendChild(
      el('line', {
        x1: a[0],
        y1: a[1],
        x2: b[0],
        y2: b[1],
        stroke: '#fff',
        'stroke-width': 2.5,
        'stroke-dasharray': '6 6',
        'stroke-opacity': 0.9,
      }),
    );
  }
  P.forEach(([x, y], i) => {
    g.appendChild(
      el('circle', { cx: x, cy: y, r: 14, fill: 'none', stroke: '#fff', 'stroke-width': 2.5 }),
    );
    g.appendChild(
      el('line', {
        x1: x - 20,
        y1: y,
        x2: x + 20,
        y2: y,
        stroke: '#fff',
        'stroke-width': 1.5,
        'stroke-opacity': 0.8,
      }),
    );
    g.appendChild(
      el('line', {
        x1: x,
        y1: y - 20,
        x2: x,
        y2: y + 20,
        stroke: '#fff',
        'stroke-width': 1.5,
        'stroke-opacity': 0.8,
      }),
    );
    const t = el('text', {
      x: x + 18,
      y: y - 14,
      'font-size': 20,
      'font-weight': 800,
      fill: '#fff',
      stroke: INK_DARK,
      'stroke-width': 4,
      'paint-order': 'stroke',
      'font-family': 'inherit',
    });
    t.textContent = i === 0 ? 'A' : 'B';
    g.appendChild(t);
  });
  svg.appendChild(g);
}
