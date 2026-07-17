import { describe, expect, it } from 'vitest';
import { csvFilename, holdsToCSV } from '../src/storage/csv';
import { blankRoute, uid } from '../src/model/route';
import type { Hold } from '../src/model/hold';

// Uniforme 160×260-cm-Lane (wie calib.test.ts)
const LANE_W = 160;
const LANE_H = 260;

function at(x: number, y: number): { nx: number; ny: number } {
  return { nx: x / LANE_W, ny: 1 - y / LANE_H };
}

function hold(over: Partial<Hold>): Hold {
  return {
    id: uid(),
    kind: 'hand',
    shape: 'incut',
    nx: 0.5,
    ny: 0.5,
    size: 16,
    role: '',
    beta: null,
    hand: '',
    ...over,
  };
}

function calibrated() {
  const r = blankRoute();
  r.name = 'Feingewicht';
  r.imgAspect = LANE_H / LANE_W;
  const a = at(20, 50),
    b = at(120, 50);
  r.calib = { ax: a.nx, ay: a.ny, bx: b.nx, by: b.ny, cm: 100 };
  return r;
}

describe('Griffliste-CSV (FR-EXP-02)', () => {
  it('mit Maßstab: Positionen in cm (x von links, y vom Boden)', () => {
    const r = calibrated();
    r.holds.push(
      hold({ ...at(60, 140), role: 'Startgriff LH', beta: 1, hand: 'L' }),
      hold({ ...at(115, 238), kind: 'foot', shape: 'smear', size: 12 }),
    );
    const lines = holdsToCSV(r).split('\r\n');
    expect(lines[0]).toBe('\ufeffLabel;Typ;Form;X;Y (von unten);Einheit;Größe;Rolle;Beta;Hand');
    expect(lines[1]).toBe('H1;Griff;Incut;60,0;140,0;cm;16;Startgriff LH;1;L');
    expect(lines[2]).toBe('F1;Tritt;Smear;115,0;238,0;cm;12;;;');
  });

  it('ohne Maßstab: Prozent-Angaben', () => {
    const r = blankRoute();
    r.holds.push(hold({ nx: 0.25, ny: 0.1 }));
    const line = holdsToCSV(r).split('\r\n')[1]!;
    expect(line).toBe('H1;Griff;Incut;25,0;90,0;%;16;;;');
  });

  it('escaped Rollen mit Semikolon/Anführungszeichen', () => {
    const r = blankRoute();
    r.holds.push(hold({ role: 'Crux; "hart"' }));
    expect(holdsToCSV(r)).toContain(';"Crux; ""hart""";');
  });

  it('Dateiname wie PNG/JSON, mit _griffe-Suffix', () => {
    expect(csvFilename(calibrated())).toBe('Feingewicht_6a_griffe.csv');
  });
});
