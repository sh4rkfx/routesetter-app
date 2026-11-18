// Griff-Panel (Bottom-Sheet, FR-EDIT-03): Typ, Form, Größe, Beta-Hand,
// Rolle/Notiz, Löschen — Verhalten exakt wie im Prototyp.
import type { HandSide, Hold } from '../model/hold';
import { holdLabel, renumberBeta } from '../model/route';
import { DEFAULT_HOLD_SIZE, SHAPES, SHDEF } from '../model/palette';
import type { EditorContext } from './context';
import { isOpen, setPanel, setPressed } from '../util/panels';

export interface SheetController {
  open(hold: Hold): void;
  close(): void;
  isOpen(): boolean;
  deleteSelected(): boolean;
}

function must<T extends Element>(sel: string): T {
  const n = document.querySelector<T>(sel);
  if (!n) throw new Error(`Element ${sel} fehlt im Markup`);
  return n;
}

export function initSheet(ctx: EditorContext): SheetController {
  const sheet = must<HTMLElement>('#sheet');
  const tag = must<HTMLElement>('#shTag');
  const shapeRow = must<HTMLElement>('#shapeRow');
  const size = must<HTMLInputElement>('#shSize');
  const role = must<HTMLInputElement>('#shRole');

  const cur = (): Hold | undefined => ctx.route.holds.find((x) => x.id === ctx.selId);

  function open(h: Hold): void {
    tag.textContent = holdLabel(ctx.route, h) + ' · ' + (h.kind === 'hand' ? 'Griff' : 'Tritt');
    sheet.querySelectorAll<HTMLElement>('#segKind button').forEach((b) => {
      setPressed(b, b.dataset.kind === h.kind);
    });
    buildShapeRow(h);
    size.value = String(h.size);
    sheet.querySelectorAll<HTMLElement>('#segHand button').forEach((b) => {
      setPressed(b, b.dataset.hand === (h.hand || ''));
    });
    role.value = h.role || '';
    setPanel(sheet, true);
  }

  function close(): void {
    setPanel(sheet, false);
    ctx.selId = null;
    ctx.render();
  }

  function buildShapeRow(h: Hold): void {
    shapeRow.innerHTML = '<span class="cap">Form</span>';
    const seg = document.createElement('div');
    seg.className = 'seg';
    for (const [val, lab] of SHAPES[h.kind]) {
      const b = document.createElement('button');
      b.textContent = lab;
      b.type = 'button';
      setPressed(b, h.shape === val);
      b.onclick = () => {
        h.shape = val;
        h.size = SHDEF[val] ?? h.size;
        ctx.touch();
        ctx.render();
        open(h);
      };
      seg.appendChild(b);
    }
    shapeRow.appendChild(seg);
    // Sidepull: Zugrichtung in 45°-Schritten drehen (FR-EDIT-08)
    if (h.shape === 'sidepull') {
      const rot = document.createElement('button');
      rot.className = 'mini';
      rot.id = 'shRotate';
      rot.title = 'Zugrichtung drehen (45°)';
      rot.innerHTML =
        '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg><span>Richtung</span>';
      rot.onclick = () => {
        h.dir = ((h.dir ?? 0) + 45) % 360;
        ctx.touch();
        ctx.render();
      };
      shapeRow.appendChild(rot);
    }
  }

  sheet.querySelectorAll<HTMLElement>('#segKind button').forEach(
    (b) =>
      (b.onclick = () => {
        const h = cur();
        if (!h) return;
        h.kind = b.dataset.kind === 'foot' ? 'foot' : 'hand';
        if (!SHAPES[h.kind].some((s) => s[0] === h.shape)) h.shape = SHAPES[h.kind][0]![0];
        h.size = SHDEF[h.shape] ?? DEFAULT_HOLD_SIZE;
        ctx.touch();
        ctx.render();
        open(h);
      }),
  );

  size.oninput = () => {
    const h = cur();
    if (h) {
      h.size = +size.value;
      ctx.render();
    }
  };
  size.onchange = () => ctx.touch();

  sheet.querySelectorAll<HTMLElement>('#segHand button').forEach(
    (b) =>
      (b.onclick = () => {
        const h = cur();
        if (!h) return;
        const hand = (b.dataset.hand ?? '') as HandSide;
        if (hand && h.beta == null) h.beta = ++ctx.betaCounter;
        if (!hand) h.beta = null;
        h.hand = hand;
        ctx.touch();
        ctx.render();
        open(h);
      }),
  );

  role.oninput = () => {
    const h = cur();
    if (h) h.role = role.value;
  };
  role.onchange = () => ctx.touch();

  must<HTMLElement>('#shDelete').addEventListener('click', () => deleteSelected());
  must<HTMLElement>('#shClose').addEventListener('click', () => close());

  /** Ausgewählten Griff löschen (Panel + Entf-Taste), mit Rückgängig. */
  function deleteSelected(): boolean {
    const h = cur();
    if (!h) return false;
    const label = holdLabel(ctx.route, h);
    ctx.route.holds = ctx.route.holds.filter((x) => x.id !== h.id);
    ctx.betaCounter = renumberBeta(ctx.route);
    close();
    ctx.touch();
    ctx.render();
    ctx.undoToast(`${label} gelöscht`);
    return true;
  }

  return { open, close, isOpen: () => isOpen(sheet), deleteSelected };
}
