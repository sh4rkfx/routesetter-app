// Griffliste als CSV (FR-EXP-02): Typ, Form, Position, Rolle, Beta.
// Mit Maßstab in cm (x von links, y vom Boden), sonst in % — deutsche
// Konvention: Semikolon-Trenner, Dezimalkomma, BOM für Excel-Umlaute.
import { cmPerUnit } from '../model/calib';
import type { HandKind, HandShape } from '../model/hold';
import { SHAPES } from '../model/palette';
import type { Route } from '../model/route';
import { holdLabel, viewBoxOf } from '../model/route';
import { shareOrDownload, type ExportOutcome } from '../util/download';
import { safeFileStem } from '../util/filename';

const SEP = ';';

function esc(v: string): string {
  return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
}

function num(v: number): string {
  return v.toFixed(1).replace('.', ',');
}

function shapeLabel(kind: HandKind, shape: HandShape): string {
  return SHAPES[kind].find(([id]) => id === shape)?.[1] ?? shape;
}

export function holdsToCSV(route: Route): string {
  const k = cmPerUnit(route);
  const vb = viewBoxOf(route);
  const unit = k == null ? '%' : 'cm';
  const rows = [
    [
      'Label',
      'Typ',
      'Form',
      'X',
      'Y (von unten)',
      'Einheit',
      'Größe',
      'Rolle',
      'Beta',
      'Hand',
    ].join(SEP),
  ];
  for (const h of route.holds) {
    const x = k == null ? h.nx * 100 : h.nx * vb.w * k;
    const y = k == null ? (1 - h.ny) * 100 : (1 - h.ny) * vb.h * k;
    rows.push(
      [
        holdLabel(route, h),
        h.kind === 'hand' ? 'Griff' : 'Tritt',
        shapeLabel(h.kind, h.shape),
        num(x),
        num(y),
        unit,
        String(h.size),
        esc(h.role),
        h.beta == null ? '' : String(h.beta),
        h.hand,
      ].join(SEP),
    );
  }
  return '\ufeff' + rows.join('\r\n') + '\r\n';
}

export function csvFilename(route: Route): string {
  return safeFileStem(route.name, route.grade) + '_griffe.csv';
}

/** Teilen/Download wie bei PNG/JSON (M5). */
export function downloadCSV(route: Route): Promise<ExportOutcome> {
  const blob = new Blob([holdsToCSV(route)], { type: 'text/csv;charset=utf-8' });
  return shareOrDownload(blob, csvFilename(route));
}
