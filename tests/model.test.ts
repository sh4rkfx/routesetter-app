import { describe, expect, it } from 'vitest';
import {
  betaChains,
  blankRoute,
  cloneRoute,
  DEFAULT_ASPECT,
  duplicateRoute,
  holdLabel,
  migrate,
  renumberBeta,
  routeErrors,
  uid,
  validateRoute,
} from '../src/model/route';
import type { Hold } from '../src/model/hold';
import { COLORS, GRADES, mix, SHAPES, SHDEF } from '../src/model/palette';

function hold(over: Partial<Hold> = {}): Hold {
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

describe('blankRoute', () => {
  it('entspricht den Prototyp-Defaults', () => {
    const r = blankRoute();
    expect(r.name).toBe('Neue Route');
    expect(r.grade).toBe('6a');
    expect(r.style).toBe('statisch');
    expect(r.angle).toBe('0');
    expect(r.color).toBe(0);
    expect(r.image).toBeNull();
    expect(r.imgAspect).toBe(DEFAULT_ASPECT);
    expect(r.holds).toEqual([]);
  });

  it('ist gültig nach validateRoute', () => {
    expect(validateRoute(blankRoute())).toBe(true);
  });
});

describe('JSON-Round-Trip', () => {
  it('überlebt Serialisierung verlustfrei und bleibt gültig', () => {
    const r = blankRoute();
    r.holds.push(
      hold({ beta: 1, hand: 'L', role: 'Start' }),
      hold({ kind: 'foot', shape: 'smear' }),
    );
    const back = JSON.parse(JSON.stringify(r));
    expect(back).toEqual(r);
    expect(validateRoute(back)).toBe(true);
    expect(migrate(back)).toEqual(r);
  });
});

describe('validateRoute / routeErrors', () => {
  it('meldet fehlende und ungültige Felder', () => {
    expect(validateRoute(null)).toBe(false);
    expect(validateRoute({})).toBe(false);
    const r = blankRoute() as unknown as Record<string, unknown>;
    r.holds = [
      {
        id: 'x',
        kind: 'hand',
        shape: 'incut',
        nx: 2,
        ny: 0.5,
        size: 16,
        role: '',
        beta: null,
        hand: '',
      },
    ];
    const errs = routeErrors(r);
    expect(errs.some((e) => e.includes('nx'))).toBe(true);
  });

  it('migrate wirft bei ungültigen Daten', () => {
    expect(() => migrate({ id: 'kaputt' })).toThrow();
  });
});

describe('holdLabel (FR-EDIT-06)', () => {
  it('nummeriert H/F getrennt nach Erstell-Reihenfolge', () => {
    const r = blankRoute();
    const h1 = hold(),
      f1 = hold({ kind: 'foot', shape: 'edge' }),
      h2 = hold();
    r.holds.push(h1, f1, h2);
    expect(holdLabel(r, h1)).toBe('H1');
    expect(holdLabel(r, h2)).toBe('H2');
    expect(holdLabel(r, f1)).toBe('F1');
  });
});

describe('betaChains / renumberBeta', () => {
  it('trennt Ketten je Hand und sortiert nach beta', () => {
    const r = blankRoute();
    r.holds.push(
      hold({ id: 'a', beta: 3, hand: 'L' }),
      hold({ id: 'b', beta: 1, hand: 'R' }),
      hold({ id: 'c', beta: 2, hand: 'L' }),
      hold({ id: 'd', beta: null, hand: '' }),
    );
    const { L, R } = betaChains(r);
    expect(L.map((h) => h.id)).toEqual(['c', 'a']);
    expect(R.map((h) => h.id)).toEqual(['b']);
  });

  it('vergibt nach Löschen lückenlos neu', () => {
    const r = blankRoute();
    r.holds.push(hold({ beta: 2, hand: 'L' }), hold({ beta: 5, hand: 'R' }));
    const counter = renumberBeta(r);
    expect(r.holds.map((h) => h.beta)).toEqual([1, 2]);
    expect(counter).toBe(2);
  });
});

describe('duplicateRoute (FR-DATA-02)', () => {
  it('tiefe Kopie mit neuer id, Namenszusatz und frischen Zeitstempeln', () => {
    const r = blankRoute();
    r.name = 'Feingewicht';
    r.created = r.updated = 1000;
    r.holds.push(hold());
    const copy = duplicateRoute(r);
    expect(copy.id).not.toBe(r.id);
    expect(copy.name).toBe('Feingewicht (Kopie)');
    expect(copy.created).toBeGreaterThan(1000);
    expect(copy.holds).toEqual(r.holds);
    expect(copy.holds[0]).not.toBe(r.holds[0]); // tiefe Kopie
    expect(validateRoute(copy)).toBe(true);
  });
});

describe('Konstanten (Prototyp-Parität)', () => {
  it('12 Grade, 8 Farben, 7 Hand- und 3 Fuß-Formen', () => {
    expect(GRADES).toHaveLength(12);
    expect(COLORS).toHaveLength(8);
    expect(SHAPES.hand).toHaveLength(7);
    expect(SHAPES.foot).toHaveLength(3);
    expect(SHDEF.jug).toBe(22);
  });

  it('mix interpoliert Hex-Farben wie im Prototyp', () => {
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mix('#fff', '#000', 0)).toBe('#ffffff');
  });
});

describe('Härtung der Validierung (Import/IndexedDB sind nicht vertrauenswürdig)', () => {
  const valid = () => {
    const r = blankRoute();
    r.holds.push(hold({ id: 'a' }), hold({ id: 'b', beta: 1, hand: 'L' }));
    return r;
  };

  it('Foto nur als Raster-Data-URL — kein Attribut-Ausbruch, keine fremden Schemes', () => {
    const r = valid() as unknown as Record<string, unknown>;
    r.image = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
    expect(validateRoute(r)).toBe(true);
    for (const bad of [
      'x" onerror="alert(1)',
      'javascript:alert(1)',
      'https://example.com/wand.jpg',
      'data:image/svg+xml;base64,PHN2Zz4=',
      'data:image/jpeg;base64,AA"><script>',
    ]) {
      r.image = bad;
      expect(validateRoute(r), bad).toBe(false);
    }
  });

  it('Farbindex muss in der Palette liegen', () => {
    const r = valid() as unknown as Record<string, unknown>;
    for (const c of [-1, 8, 1.5, NaN]) {
      r.color = c;
      expect(validateRoute(r), String(c)).toBe(false);
    }
    r.color = 7;
    expect(validateRoute(r)).toBe(true);
  });

  it('doppelte Griff-IDs werden abgelehnt (Auswahl/Drag träfe sonst den falschen)', () => {
    const r = valid();
    r.holds[1]!.id = 'a';
    expect(routeErrors(r)).toContain('holds: doppelte IDs');
  });

  it('Beta-Nummern sind ganze Zahlen ≥ 1, Größe > 0', () => {
    const r = valid();
    r.holds[1]!.beta = 0;
    expect(validateRoute(r)).toBe(false);
    r.holds[1]!.beta = 1.5;
    expect(validateRoute(r)).toBe(false);
    r.holds[1]!.beta = 2;
    r.holds[0]!.size = 0;
    expect(validateRoute(r)).toBe(false);
  });
});

describe('cloneRoute (Undo-Historie)', () => {
  it('teilt den Foto-String, kopiert aber Griffe und Kalibrierung', () => {
    const r = blankRoute();
    r.image = 'data:image/jpeg;base64,' + 'A'.repeat(1000);
    r.holds.push(hold());
    r.calib = { ax: 0.1, ay: 0.1, bx: 0.9, by: 0.1, cm: 100 };
    const c = cloneRoute(r);
    expect(c).toEqual(r);
    expect(c.image).toBe(r.image); // gleicher (unveränderlicher) String
    expect(c.holds).not.toBe(r.holds);
    expect(c.holds[0]).not.toBe(r.holds[0]);
    expect(c.calib).not.toBe(r.calib);
    c.holds[0]!.nx = 0.99;
    c.calib!.cm = 5;
    expect(r.holds[0]!.nx).toBe(0.5);
    expect(r.calib.cm).toBe(100);
  });

  it('ohne Kalibrierung entsteht kein calib-Feld', () => {
    expect('calib' in cloneRoute(blankRoute())).toBe(false);
  });
});

describe('uid', () => {
  it('1000 IDs in einer Schleife sind eindeutig', () => {
    expect(new Set(Array.from({ length: 1000 }, uid)).size).toBe(1000);
  });
});
