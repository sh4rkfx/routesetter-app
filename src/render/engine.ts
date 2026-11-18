// Rendering-Engine (SPEC §11) — die visuelle Signatur des Prototyps.
// Alle Farben werden als konkrete Werte gesetzt (keine CSS-Variablen in
// SVG-Attributen), damit der PNG-Export korrekt rastert.
import type { Hold } from '../model/hold';
import type { Route } from '../model/route';
import { betaChains, holdLabel, viewBoxOf } from '../model/route';
import type { GradeColor } from '../model/palette';
import { COLORS, LH_COLOR, RH_COLOR, mix } from '../model/palette';
import { cmPerUnit } from '../model/calib';
import { reachChecks } from '../model/check';

export const NS = 'http://www.w3.org/2000/svg';

export function el(tag: string, attrs: Record<string, string | number> = {}): SVGElement {
  const n = document.createElementNS(NS, tag) as SVGElement;
  for (const k in attrs) n.setAttribute(k, String(attrs[k]));
  return n;
}

/** Mulberry32-artiger PRNG — deterministisch pro Seed (Blob-Jitter). */
export function rng(s: number): () => number {
  s >>>= 0;
  return () => {
    s += 0x6d2b79f5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stabiler Hash der Hold-id → Blob-Seed (gleiche id ⇒ gleicher Pfad). */
export function hashId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * Organischer "Blob": geschlossener Catmull-Rom-Pfad mit seed-basiertem
 * Radius-Jitter (SPEC §11).
 */
export function blob(
  cx: number,
  cy: number,
  r: number,
  seed: number,
  sxr = 1,
  syr = 1,
  pts = 11,
  jit = 0.2,
): string {
  const rnd = rng(seed);
  const P: [number, number][] = [];
  for (let i = 0; i < pts; i++) {
    const a = (i / pts) * Math.PI * 2,
      rr = r * (1 - jit + rnd() * jit * 2);
    P.push([cx + Math.cos(a) * rr * sxr, cy + Math.sin(a) * rr * syr]);
  }
  const first = P[0]!;
  let d = `M${first[0].toFixed(1)},${first[1].toFixed(1)}`;
  for (let i = 0; i < pts; i++) {
    const p0 = P[(i - 1 + pts) % pts]!,
      p1 = P[i]!,
      p2 = P[(i + 1) % pts]!,
      p3 = P[(i + 2) % pts]!;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6,
      c1y = p1[1] + (p2[1] - p0[1]) / 6,
      c2x = p2[0] - (p3[0] - p1[0]) / 6,
      c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += `C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d + 'Z';
}

export { viewBoxOf } from '../model/route';

export interface ViewOptions {
  betaOn: boolean;
  labelsOn: boolean;
  selId: string | null;
  /** Kalibrier-Modus aktiv (M2): Punkt-Marker statt Maßstabsbalken zeigen */
  calibMode?: boolean;
  /** Bereits getippte Kalibrier-Punkte (0–2), normalisiert */
  calibDraft?: { nx: number; ny: number }[];
  /** Check-Ansicht (M2): Zugweiten in cm + Reach-/Morpho-Färbung */
  checkOn?: boolean;
}

/** Form-Charakter über Skalierung/Jitter (SPEC §11). */
function shapeScale(h: Hold): { sxr: number; syr: number; pts: number; jit: number } {
  let sxr = 1,
    syr = 1;
  if (h.shape === 'flat') {
    sxr = 1.25;
    syr = 0.72;
  } else if (h.shape === 'sidepull') {
    sxr = 0.8;
    syr = 1.35;
  } else if (h.shape === 'edge' || h.shape === 'chip') {
    sxr = 1.1;
    syr = 0.85;
  } else if (h.shape === 'smear') {
    sxr = 1.5;
    syr = 0.5;
  } else if (h.shape === 'pinch') {
    sxr = 0.75;
    syr = 1.25;
  } else if (h.shape === 'sloper') {
    sxr = 1.3;
    syr = 1.05;
  }
  const edgy = h.shape === 'edge' || h.shape === 'chip';
  return { sxr, syr, pts: edgy ? 8 : 11, jit: edgy ? 0.1 : 0.2 };
}

function makeHold(
  route: Route,
  h: Hold,
  i: number,
  C: GradeColor,
  vb: { w: number; h: number },
  view: ViewOptions,
): SVGElement {
  const cx = h.nx * vb.w,
    cy = h.ny * vb.h,
    r = h.size * (vb.w / 240);
  const foot = h.kind === 'foot';
  const g = el('g', {
    class: 'hold-hit',
    'data-id': h.id,
    'data-sel': h.id === view.selId ? '1' : '0',
    tabindex: 0,
  });
  // Auswahl-Halo + weicher Schlagschatten
  g.appendChild(
    el('circle', {
      class: 'halo',
      cx,
      cy,
      r: r + 11,
      fill: 'none',
      stroke: '#fff',
      'stroke-width': 2,
    }),
  );
  g.appendChild(
    el('ellipse', {
      cx: cx + 2,
      cy: cy + r * 0.55,
      rx: r,
      ry: r * 0.5,
      fill: '#000',
      'fill-opacity': 0.32,
    }),
  );

  const { sxr, syr, pts, jit } = shapeScale(h);
  const d = blob(cx, cy, r, hashId(h.id), sxr, syr, pts, jit);

  // Radialer Verlauf hi→c→lo; Tritte mit gedämpftem Highlight
  const gid = 'g' + i;
  const grad = el('radialGradient', { id: gid, cx: '38%', cy: '32%', r: '75%' });
  const hi = foot ? mix(C.hi, '#1a1d22', 0.4) : C.hi;
  grad.appendChild(el('stop', { offset: 0, 'stop-color': hi }));
  grad.appendChild(el('stop', { offset: 0.55, 'stop-color': C.c }));
  grad.appendChild(el('stop', { offset: 1, 'stop-color': C.lo }));
  g.appendChild(grad);
  g.appendChild(
    el('path', { d, fill: `url(#${gid})`, stroke: 'rgba(0,0,0,.35)', 'stroke-width': 1.2 }),
  );

  // Grip-Kante (Incut-Lippe) bei incut/jug/edge
  if (['incut', 'jug', 'edge'].includes(h.shape))
    g.appendChild(
      el('path', {
        d: `M${cx - r * 0.6},${cy - r * 0.28} Q${cx},${cy - r * 0.62} ${cx + r * 0.6},${cy - r * 0.28}`,
        fill: 'none',
        stroke: '#fff',
        'stroke-opacity': 0.35,
        'stroke-width': 1.8,
        'stroke-linecap': 'round',
      }),
    );
  // Sidepull-Richtungspfeil, drehbar über h.dir (FR-EDIT-08);
  // ohne dir identisch zum Prototyp (Pfeil rechts)
  if (h.shape === 'sidepull') {
    const arrow = el('path', {
      fill: '#fff',
      'fill-opacity': 0.55,
      d: `M${cx + (r + 4)},${cy} l-8,-6 l0,12 Z`,
    });
    if (h.dir) arrow.setAttribute('transform', `rotate(${h.dir} ${cx} ${cy})`);
    g.appendChild(arrow);
  }
  // Tritt-Ring: gestrichelt in Grad-Farbe
  if (foot)
    g.appendChild(
      el('path', {
        d: blob(cx, cy, r + 5, hashId(h.id) + 99, sxr, syr, 10, 0.12),
        fill: 'none',
        stroke: C.c,
        'stroke-opacity': 0.55,
        'stroke-width': 1.6,
        'stroke-dasharray': '4 4',
      }),
    );
  // Label mit dunkler Kontur für Lesbarkeit auf Foto
  if (view.labelsOn) {
    const t = el('text', {
      x: cx + r + 7,
      y: cy - r - 4,
      'font-size': 22,
      'font-weight': 800,
      fill: foot ? '#c9cfd8' : '#fff',
      stroke: '#0e1114',
      'stroke-width': 4,
      'paint-order': 'stroke',
      'font-family': 'inherit',
    });
    t.textContent = holdLabel(route, h);
    g.appendChild(t);
  }
  // Reihenfolge-Badge (Hand-farbig)
  if (h.beta != null) {
    const b = el('g');
    b.appendChild(
      el('circle', {
        cx: cx - r - 2,
        cy: cy - r - 2,
        r: 11,
        fill: h.hand === 'L' ? LH_COLOR : h.hand === 'R' ? RH_COLOR : '#666',
        stroke: '#0e1114',
        'stroke-width': 2,
      }),
    );
    const bt = el('text', {
      x: cx - r - 2,
      y: cy - r + 2.5,
      'font-size': 13,
      'font-weight': 800,
      fill: '#0e1114',
      'text-anchor': 'middle',
    });
    bt.textContent = String(h.beta);
    b.appendChild(bt);
    g.appendChild(b);
  }
  return g;
}

function drawBeta(g: SVGElement, route: Route, vb: { w: number; h: number }): void {
  const { L, R } = betaChains(route);
  const chain = (arr: Hold[], color: string) => {
    for (let i = 0; i < arr.length - 1; i++) {
      const a = arr[i]!,
        b = arr[i + 1]!,
        x1 = a.nx * vb.w,
        y1 = a.ny * vb.h,
        x2 = b.nx * vb.w,
        y2 = b.ny * vb.h;
      g.appendChild(
        el('line', {
          x1,
          y1,
          x2,
          y2,
          stroke: color,
          'stroke-width': 3.2,
          'stroke-linecap': 'round',
          'stroke-dasharray': '1 12',
          opacity: 0.9,
        }),
      );
      // Pfeilspitze bei 60 % der Strecke
      const ang = Math.atan2(y2 - y1, x2 - x1),
        mx = x1 + (x2 - x1) * 0.6,
        my = y1 + (y2 - y1) * 0.6,
        s = 10;
      g.appendChild(
        el('path', {
          fill: color,
          opacity: 0.95,
          d: `M${mx},${my} L${mx - Math.cos(ang - 0.5) * s},${my - Math.sin(ang - 0.5) * s} L${mx - Math.cos(ang + 0.5) * s},${my - Math.sin(ang + 0.5) * s} Z`,
        }),
      );
    }
  };
  chain(L, LH_COLOR);
  chain(R, RH_COLOR);
}

/**
 * Zeichnet das komplette Overlay (Schema-Hintergrund, Beta-Layer, Griffe)
 * in das gegebene SVG. Deterministisch: gleiche Route + View ⇒ gleicher Baum.
 */
export function renderOverlay(svg: SVGSVGElement, route: Route, view: ViewOptions): void {
  const vb = viewBoxOf(route);
  svg.setAttribute('viewBox', `0 0 ${vb.w} ${vb.h}`);
  svg.innerHTML = '';
  const C = COLORS[route.color] ?? COLORS[0]!;
  // T-Nut-Raster-Schema, wenn kein Foto (FR-WALL-04)
  if (!route.image) {
    svg.appendChild(el('rect', { x: 0, y: 0, width: vb.w, height: vb.h, fill: '#191c21' }));
    const g = el('g');
    for (let gx = vb.w * 0.1; gx < vb.w * 0.92; gx += vb.w * 0.11)
      for (let gy = vb.h * 0.06; gy < vb.h * 0.94; gy += vb.w * 0.11)
        g.appendChild(el('circle', { cx: gx, cy: gy, r: 2.4, fill: '#fff', 'fill-opacity': 0.06 }));
    svg.appendChild(g);
    svg.appendChild(
      el('line', {
        x1: 0,
        y1: vb.h - 3,
        x2: vb.w,
        y2: vb.h - 3,
        stroke: C.c,
        'stroke-opacity': 0.4,
        'stroke-width': 3,
      }),
    );
  }
  const bg = el('g', { opacity: view.betaOn ? 1 : 0, style: 'transition:opacity .25s' });
  svg.appendChild(bg);
  drawBeta(bg, route, vb);
  route.holds.forEach((h, i) => svg.appendChild(makeHold(route, h, i, C, vb, view)));
  if (view.checkOn && !view.calibMode) drawChecks(svg, route, vb);
  // cm-Skala (M2, FR-WALL-06); im Kalibrier-Modus stattdessen die Punkte
  if (view.calibMode) drawCalibDraft(svg, view.calibDraft ?? [], vb);
  else if (route.calib) drawScaleBar(svg, route, vb);
}

/** Farben je Reach-Level — konkret, Export-sicher. */
export const CHECK_COLORS = { ok: '#c9cfd8', wide: '#f2c023', morpho: '#ff556e' } as const;

function drawChecks(svg: SVGSVGElement, route: Route, vb: { w: number; h: number }): void {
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

// Alle Farben konkret (Export-sicher, SPEC §11): weiß mit dunkler Kontur.
const INK_DARK = '#0e1114';

function drawScaleBar(svg: SVGSVGElement, route: Route, vb: { w: number; h: number }): void {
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

function drawCalibDraft(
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
