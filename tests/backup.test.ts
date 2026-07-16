import { describe, expect, it } from 'vitest';
import { backupFilename, parseRouteJSON, routeToJSON } from '../src/storage/backup';
import { feingewicht } from './fixtures/feingewicht';

describe('JSON-Backup (FR-DATA-04)', () => {
  it('Export → Import ist verlustfrei', () => {
    const r = feingewicht();
    const back = parseRouteJSON(routeToJSON(r));
    expect(back).toEqual(r);
  });

  it('Dateiname wie beim PNG-Export, nur .json', () => {
    expect(backupFilename(feingewicht())).toBe('Feingewicht_6a.json');
  });

  it('kaputtes JSON wird abgelehnt', () => {
    expect(() => parseRouteJSON('{nicht json')).toThrow('kein gültiges JSON');
  });

  it('gültiges JSON mit falschem Schema wird abgelehnt (SPEC §9)', () => {
    expect(() => parseRouteJSON('{"id":"x"}')).toThrow();
    const r = feingewicht() as unknown as { holds: { nx: number }[] };
    r.holds[0]!.nx = 7; // außerhalb 0..1
    expect(() => parseRouteJSON(JSON.stringify(r))).toThrow('nx');
  });
});
