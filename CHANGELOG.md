# Changelog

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
