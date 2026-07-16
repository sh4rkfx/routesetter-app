// JSON-Backup/-Transfer (FR-DATA-04, SPEC §14.3): eine Route als Datei
// exportieren und wieder importieren. Import validiert strikt gegen
// SPEC §9 (via migrate) — kaputte Dateien laden nie kaputte Routen.
import type { Route } from '../model/route';
import { migrate } from '../model/route';

export function routeToJSON(route: Route): string {
  return JSON.stringify(route, null, 2);
}

export function backupFilename(route: Route): string {
  return (route.name || 'route').replace(/\s+/g, '_') + '_' + route.grade + '.json';
}

/** Wirft bei ungültigem JSON oder Schema-Verstoß (Meldung für den Toast). */
export function parseRouteJSON(text: string): Route {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Datei ist kein gültiges JSON');
  }
  return migrate(data);
}

/** Download wie beim PNG-Export: Anchor-Klick, URL nach 2 s freigeben. */
export function downloadJSON(route: Route): void {
  const blob = new Blob([routeToJSON(route)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = backupFilename(route);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
