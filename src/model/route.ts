import type { Hold } from './hold';
import { FOOT_SHAPES, HAND_SHAPES } from './hold';
import { COLORS } from './palette';

/**
 * Zwei-Punkt-Kalibrierung (FR-WALL-06): Punkte normalisiert (0–1) wie
 * Griffe — überleben Foto-Ersetzen; cm = realer Abstand zwischen A und B.
 * Annahme: frontal fotografiert (uniformer Maßstab, keine Perspektivkorrektur).
 */
export interface Calibration {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  cm: number;
}

export interface Route {
  id: string;
  name: string;
  /** Font-Skala, z. B. "6a", "6b+" */
  grade: string;
  /** "statisch" | "dynamisch" | "technisch" | ... */
  style: string;
  /** Wandwinkel in Grad als String, "-5" = Platte */
  angle: string;
  /** Index in COLORS-Palette */
  color: number;
  /** komprimiertes JPEG als dataURL, oder null */
  image: string | null;
  /** Höhe/Breite des Bildes (für viewBox) */
  imgAspect: number;
  holds: Hold[];
  /** epoch ms */
  created: number;
  /** epoch ms */
  updated: number;
  /** Maßstab (M2, FR-WALL-06) — additiv-optional, keine Migration nötig */
  calib?: Calibration;
  /** Referenz-Körpergröße in cm für den Reach-Check (Default 170) */
  bodyHeight?: number;
}

/** viewBox-Größe aus der Route (Prototyp: 0 0 1000 {1000*imgAspect}). */
export function viewBoxOf(route: Route): { w: number; h: number } {
  return { w: 1000, h: Math.round(1000 * route.imgAspect) };
}

/** Standard-Seitenverhältnis des Raster-Schemas (Prototyp: viewBox 1000×1300). */
export const DEFAULT_ASPECT = 1300 / 1000;

/**
 * Kollisionsfreie IDs: crypto.randomUUID wo verfügbar (alle Zielbrowser in
 * Secure Contexts), sonst der Prototyp-Fallback. Der Seed-Generator legt
 * >20 IDs in derselben Millisekunde an — dort war der Fallback mit nur
 * 5 Zufallszeichen die schwächste Stelle. Bestehende IDs bleiben gültig;
 * die Blob-Form leitet sich weiterhin deterministisch aus der ID ab.
 */
export function uid(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

/**
 * Kopie für Undo-Historie & Speichern. Teilt den (unveränderlichen) Foto-
 * String statt ihn zu duplizieren — structuredClone kopierte das bis zu
 * ~0,5 MB große JPEG bei jedem der 50 Undo-Schritte (≈ 25 MB auf dem Handy).
 */
export function cloneRoute(r: Route): Route {
  return {
    ...r,
    holds: r.holds.map((h) => ({ ...h })),
    ...(r.calib ? { calib: { ...r.calib } } : {}),
  };
}

export function blankRoute(): Route {
  return {
    id: uid(),
    name: 'Neue Route',
    grade: '6a',
    style: 'statisch',
    angle: '0',
    color: 0,
    image: null,
    imgAspect: DEFAULT_ASPECT,
    holds: [],
    created: Date.now(),
    updated: Date.now(),
  };
}

/** Label nach Erstell-Reihenfolge je Kind: H1..Hn / F1..Fn (FR-EDIT-06). */
export function holdLabel(route: Route, h: Hold): string {
  const same = route.holds.filter((x) => x.kind === h.kind);
  const i = same.indexOf(h) + 1;
  return (h.kind === 'hand' ? 'H' : 'F') + i;
}

/** Beta-Ableitung (SPEC §9): pro Hand alle Griffe mit beta != null, nach beta sortiert. */
export function betaChains(route: Route): { L: Hold[]; R: Hold[] } {
  const byHand = (hand: 'L' | 'R') =>
    route.holds
      .filter((h) => h.hand === hand && h.beta != null)
      .sort((a, b) => (a.beta as number) - (b.beta as number));
  return { L: byHand('L'), R: byHand('R') };
}

/** Beta-Nummern lückenlos 1..n neu vergeben; liefert den neuen Zähler-Stand. */
export function renumberBeta(route: Route): number {
  const withB = route.holds
    .filter((h) => h.beta != null)
    .sort((a, b) => (a.beta as number) - (b.beta as number));
  withB.forEach((h, i) => (h.beta = i + 1));
  return withB.length;
}

/** Tiefe Kopie mit neuer id und neuen Zeitstempeln (FR-DATA-02). */
export function duplicateRoute(r: Route): Route {
  const copy = cloneRoute(r);
  copy.id = uid();
  copy.name = r.name + ' (Kopie)';
  copy.created = Date.now();
  copy.updated = Date.now();
  return copy;
}

const ALL_SHAPES = new Set([...HAND_SHAPES, ...FOOT_SHAPES]);

function holdErrors(value: unknown, i: number): string[] {
  const errs: string[] = [];
  const p = `holds[${i}]`;
  if (typeof value !== 'object' || value === null) return [`${p}: kein Objekt`];
  const h = value as Record<string, unknown>;
  if (typeof h.id !== 'string' || !h.id) errs.push(`${p}.id fehlt`);
  if (h.kind !== 'hand' && h.kind !== 'foot') errs.push(`${p}.kind ungültig`);
  if (typeof h.shape !== 'string' || !ALL_SHAPES.has(h.shape as never))
    errs.push(`${p}.shape ungültig`);
  for (const k of ['nx', 'ny'] as const) {
    const v = h[k];
    if (typeof v !== 'number' || !isFinite(v) || v < 0 || v > 1)
      errs.push(`${p}.${k} nicht in 0..1`);
  }
  if (typeof h.size !== 'number' || !isFinite(h.size) || h.size <= 0)
    errs.push(`${p}.size ungültig`);
  if (typeof h.role !== 'string') errs.push(`${p}.role ungültig`);
  if (h.beta !== null && !(Number.isInteger(h.beta) && (h.beta as number) >= 1))
    errs.push(`${p}.beta ungültig`);
  if (h.hand !== 'L' && h.hand !== 'R' && h.hand !== '') errs.push(`${p}.hand ungültig`);
  if (h.dir !== undefined && (typeof h.dir !== 'number' || !isFinite(h.dir)))
    errs.push(`${p}.dir ungültig`);
  return errs;
}

/**
 * Nur echte Raster-Daten-URLs als Foto zulassen. Sicherheitsrelevant: das
 * Feld stammt u. U. aus einer importierten JSON-Datei und landet in
 * img-src bzw. im DOM — kein Raum für Attribut-Ausbrüche oder andere
 * Schemes (javascript:, http: ⇒ wäre zudem ein Offline-Bruch, NFR-01).
 */
const IMAGE_DATA_URL = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

/** Prüft eine (z. B. aus IndexedDB/JSON geladene) Route gegen SPEC §9. */
export function routeErrors(value: unknown): string[] {
  if (typeof value !== 'object' || value === null) return ['Route: kein Objekt'];
  const r = value as Record<string, unknown>;
  const errs: string[] = [];
  if (typeof r.id !== 'string' || !r.id) errs.push('id fehlt');
  for (const k of ['name', 'grade', 'style', 'angle'] as const)
    if (typeof r[k] !== 'string') errs.push(`${k} ungültig`);
  if (!Number.isInteger(r.color) || (r.color as number) < 0 || (r.color as number) >= COLORS.length)
    errs.push('color ungültig');
  if (r.image !== null && (typeof r.image !== 'string' || !IMAGE_DATA_URL.test(r.image)))
    errs.push('image ungültig (nur JPEG/PNG/WebP als Data-URL)');
  if (typeof r.imgAspect !== 'number' || !isFinite(r.imgAspect) || r.imgAspect <= 0)
    errs.push('imgAspect ungültig');
  for (const k of ['created', 'updated'] as const)
    if (typeof r[k] !== 'number') errs.push(`${k} ungültig`);
  if (!Array.isArray(r.holds)) errs.push('holds kein Array');
  else {
    r.holds.forEach((h, i) => errs.push(...holdErrors(h, i)));
    // Doppelte IDs brechen Auswahl/Drag (find() trifft immer den ersten)
    const ids = r.holds.map((h) => (h as { id?: unknown }).id);
    if (new Set(ids).size !== ids.length) errs.push('holds: doppelte IDs');
  }
  if (r.calib !== undefined) errs.push(...calibErrors(r.calib));
  if (
    r.bodyHeight !== undefined &&
    (typeof r.bodyHeight !== 'number' || !isFinite(r.bodyHeight) || r.bodyHeight <= 0)
  )
    errs.push('bodyHeight ungültig');
  return errs;
}

function calibErrors(value: unknown): string[] {
  if (typeof value !== 'object' || value === null) return ['calib: kein Objekt'];
  const c = value as Record<string, unknown>;
  const errs: string[] = [];
  for (const k of ['ax', 'ay', 'bx', 'by'] as const) {
    const v = c[k];
    if (typeof v !== 'number' || !isFinite(v) || v < 0 || v > 1)
      errs.push(`calib.${k} nicht in 0..1`);
  }
  if (typeof c.cm !== 'number' || !isFinite(c.cm) || c.cm <= 0) errs.push('calib.cm ungültig');
  return errs;
}

export function validateRoute(value: unknown): value is Route {
  return routeErrors(value).length === 0;
}

/**
 * Migrationspfad für gespeicherte Routen (SPEC §18.8).
 * Schema-Version 1 = Prototyp-Format; aktuell keine Migration nötig.
 */
export function migrate(stored: unknown): Route {
  if (!validateRoute(stored)) {
    throw new Error('Gespeicherte Route ist ungültig: ' + routeErrors(stored).join(', '));
  }
  return stored;
}
