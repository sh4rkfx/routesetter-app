// JSON-Backup/-Transfer (FR-DATA-04, SPEC §14.3): eine Route als Datei
// exportieren und wieder importieren. Import validiert strikt gegen
// SPEC §9 (via migrate) — kaputte Dateien laden nie kaputte Routen.
import type { Route } from '../model/route';
import { migrate } from '../model/route';
import { shareOrDownload, type ExportOutcome } from '../util/download';
import { safeFileStem } from '../util/filename';

export function routeToJSON(route: Route): string {
  return JSON.stringify(route, null, 2);
}

export function backupFilename(route: Route): string {
  return safeFileStem(route.name, route.grade) + '.json';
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

/** Teilen/Download wie beim PNG-Export (M5). */
export function downloadJSON(route: Route): Promise<ExportOutcome> {
  const blob = new Blob([routeToJSON(route)], { type: 'application/json' });
  return shareOrDownload(blob, backupFilename(route));
}
