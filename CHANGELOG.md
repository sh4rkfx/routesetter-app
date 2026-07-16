# Changelog

## M1 — Editor-Feinschliff (2026-07-16)

### Neu
- **Undo/Redo** (FR-EDIT-09): 50 Schritte, Buttons ↩/↪ neben den View-Toggles,
  Tastatur Strg/Cmd+Z (+Umschalt bzw. Strg+Y). Deckt Griffe, Meta, Farbe und Foto ab.
- **Beta-Modus als Werkzeug** (FR-BETA-04): β-Tool in der Werkzeugleiste — Griffe in
  Reihenfolge antippen, Hand alterniert automatisch, erneuter Tipp entfernt aus der Beta.
- **Sidepull-Zugrichtung drehbar** (FR-EDIT-08): „⟳ Richtung"-Button im Griff-Panel
  (45°-Schritte). Neues optionales Feld `Hold.dir` (Grad) — additiv, alte Routen
  bleiben ohne Migration gültig.
- **Route duplizieren** (FR-DATA-02): ⧉-Button pro Bibliothekseintrag.
- **JSON-Backup** (FR-DATA-04): Route als JSON exportieren/importieren
  (Bibliotheks-Footer), Import strikt gegen SPEC §9 validiert.

### Intern
- App-Smoke-Test: `boot()` gegen das echte `index.html`-Markup (fängt
  Verdrahtungsfehler, z. B. unbound `structuredClone` → „Illegal invocation").

## M0 — Refactor (2026-07-15)

Prototyp (`prototype/index.html`) in ein wartbares, typsicheres Projekt überführt —
funktional identisch, plus Tests und Build (SPEC §15 M0, NFR-07).

### Geändert
- **Stack:** Vite 5 + TypeScript (strict), kein UI-Framework; Vitest + happy-dom;
  vite-plugin-pwa (Workbox generateSW, `registerType: 'prompt'`); ESLint/Prettier.
- **Struktur** entlang SPEC §14.2: `model/`, `render/`, `editor/`, `generator/`,
  `storage/`, `ui/`, `pwa/`; CSS aus dem HTML nach `src/style.css` ausgelagert.
- **Rendering-Engine isoliert** (`render/engine.ts`): deterministisch pro Hold-`id`,
  Snapshot- und Determinismus-Tests gegen die Fixture „Feingewicht" (SPEC Anhang B).
- **Datenmodell** (SPEC §9) mit `validateRoute()` und `migrate()`-Stub (Schema v1).

### Gefixt (dokumentierte Abweichungen vom Prototyp)
- Board kollabierte ohne Foto auf Höhe 0 — Raster-Schema war unsichtbar
  (verletzte FR-WALL-04). Jetzt explizite Höhe aus dem Seitenverhältnis.
- Empty-State-Overlay verschluckte den ersten Tap — Griffe direkt aufs Raster
  setzen war unmöglich (verletzte FR-EDIT-01). Jetzt `pointer-events: none`.
- Tote, defekte `px()`-Hilfsfunktion aus dem Prototyp nicht portiert.

### Tests
- `model`: Round-Trip, Default-Route, Validierung, Beta-Ketten, Konstanten
- `engine`: Golden-Sample-Snapshot „Feingewicht", Determinismus, keine CSS-Variablen in SVG
- `export`: Blob-Erzeugung, 2×-Maße, Titelzeile, Foto-Hintergrund
- `seed`: 7a vs. 5a (Größe/Streuung/Züge), Struktur, Editierbarkeit
- `storage`: Round-Trip mit fake-indexeddb, blockierter Storage (NFR-06)
