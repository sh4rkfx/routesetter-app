// Werkzeugleiste (FR-EDIT-01): 5 Hand- + 2 Fuß-Werkzeuge wie im Prototyp.
// CSS-Variablen sind hier ok — das ist HTML-UI, nicht das Export-SVG.
import type { HandKind, HandShape } from '../model/hold';
import type { EditorContext } from './context';
import { setPressed } from '../util/panels';

const ITEMS: readonly [HandKind | 'beta', HandShape, string, string][] = [
  ['hand', 'incut', 'Incut-Griff', 'H'],
  ['hand', 'edge', 'Kante', 'H'],
  ['hand', 'sidepull', 'Sidepull', 'H'],
  ['hand', 'jug', 'Jug', 'H'],
  ['hand', 'sloper', 'Sloper', 'H'],
  ['foot', 'edge', 'Fuß-Kante', 'F'],
  ['foot', 'smear', 'Smear', 'F'],
  // Beta-Modus (FR-BETA-04): Griffe in Reihenfolge antippen
  ['beta', 'incut', 'Beta-Modus: Griffe in Reihenfolge antippen', 'β'],
];

function iconFor(kind: HandKind | 'beta', shape: HandShape): string {
  if (kind === 'beta')
    return `<div class="swatchdot" style="background:linear-gradient(120deg,var(--lh),var(--rh));border-radius:50%"></div>`;
  const col = kind === 'foot' ? 'var(--dim)' : 'var(--route)';
  if (shape === 'jug')
    return `<div class="swatchdot" style="background:${col};border-radius:9px"></div>`;
  if (shape === 'sidepull')
    return `<div class="swatchdot" style="background:${col};transform:rotate(20deg);border-radius:3px 8px 3px 8px"></div>`;
  if (shape === 'smear')
    return `<div class="swatchdot" style="background:${col};height:8px;border-radius:6px;opacity:.7"></div>`;
  if (shape === 'sloper')
    return `<div class="swatchdot" style="background:${col};border-radius:50%"></div>`;
  return `<div class="swatchdot" style="background:${col}"></div>`;
}

export function buildToolbar(container: HTMLElement, ctx: EditorContext): void {
  container.innerHTML = '';
  for (const [kind, shape, label, short] of ITEMS) {
    const b = document.createElement('button');
    b.className = 'tool';
    b.title = label;
    b.setAttribute('aria-label', label);
    b.dataset.kind = kind;
    b.dataset.shape = shape;
    b.innerHTML = iconFor(kind, shape) + (short ? `<small>${short}</small>` : '');
    b.onclick = () => {
      ctx.tool = { kind, shape };
      container
        .querySelectorAll<HTMLElement>('.tool')
        .forEach((t) => setPressed(t, false, 'active'));
      setPressed(b, true, 'active');
    };
    container.appendChild(b);
  }
  const first = container.firstElementChild as HTMLElement;
  container
    .querySelectorAll<HTMLElement>('.tool')
    .forEach((t) => setPressed(t, t === first, 'active'));
  ctx.tool = { kind: 'hand', shape: 'incut' };
}
