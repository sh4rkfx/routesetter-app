# Claude-Code-Kickoff — Meilenstein M0 (Refactor)

> **So benutzt du das:** Lege `SPEC.md` und die Prototyp-Dateien (`index.html`, `manifest.webmanifest`, `sw.js`, `icon-192.png`, `icon-512.png`, `README.md`) ins leere Repo. Öffne Claude Code im Repo-Root und füge **alles ab „--- PROMPT START ---"** als erste Nachricht ein.
>
> **Stack-Entscheidung (Q1):** Dieser Prompt setzt **Option B — Vite + TypeScript, kein UI-Framework** voraus (Empfehlung aus SPEC §14.1). Willst du A oder C, passe im Prompt nur den Abschnitt „Stack & Setup" an.

---

--- PROMPT START ---

Du bist der Lead-Entwickler für **Setline**, eine offline-fähige PWA für Boulder-Routensetzer. Im Repo liegen `SPEC.md` (verbindliches Briefing) und ein lauffähiger Vanilla-Prototyp (`index.html` + `sw.js` + `manifest.webmanifest` + Icons).

**Lies zuerst `SPEC.md` vollständig**, insbesondere §9 (Datenmodell), §11 (Rendering-Engine — Signatur), §12 (Seed-Generator), §14 (Architektur) und §18 (Arbeitsanweisungen). Der Prototyp ist die funktionale und visuelle Referenz.

## Dein Auftrag: Meilenstein M0 — Refactor

Überführe den Prototyp in ein wartbares, typsicheres Projekt, **ohne Rendering, Verhalten oder UX zu verschlechtern**. Am Ende von M0 muss die App funktional identisch zum Prototyp sein — nur sauber strukturiert, getestet und build-basiert. Keine neuen Features in M0 (die kommen in M1–M4).

### Stack & Setup
- **Vite + TypeScript**, kein UI-Framework (Vanilla TS + DOM/SVG).
- **PWA** via `vite-plugin-pwa` (Workbox): Precache des App-Shells, `registerType: 'prompt'` vorbereiten (Update-Hinweis kommt erst in M3).
- **Tests** mit Vitest. Für Rendering: DOM über `jsdom` oder `happy-dom`.
- Kein Runtime-Zugriff auf CDNs/Fonts/Analytics — **alles lokal/gebundlet** (System-Font-Stack beibehalten, wie im Prototyp). Das ist eine harte Randbedingung (SPEC NFR-01).

### Zielstruktur (SPEC §14.2)
```
src/
  model/     route.ts, hold.ts, palette.ts        # Typen (SPEC §9), COLORS/GRADES/SHAPES/SHDEF, Validierung
  render/    engine.ts, export.ts                 # Blob/Shading/Beta (SPEC §11), PNG-Export
  editor/    pointer.ts, tools.ts, sheet.ts       # add/move/select, Werkzeugleiste, Griff-Panel
  generator/ seed.ts                              # Offline-Regeln (SPEC §12), 1:1 aus Prototyp portiert
  storage/   db.ts                                # IndexedDB (Store "routes", keyPath "id")
  ui/        app.ts, meta.ts, library.ts, toast.ts
  pwa/       registerSW.ts
tests/       engine.test.ts, seed.test.ts, storage.test.ts, model.test.ts
index.html
public/      manifest.webmanifest, icon-192.png, icon-512.png
```

### Vorgehen (kleine, überprüfbare Schritte — je ein Commit)
1. **Projekt-Setup:** Vite+TS, Vitest, `vite-plugin-pwa`, ESLint/Prettier, `npm run dev/build/test`. Verifiziere, dass `build` einen rein statischen Output erzeugt.
2. **Datenmodell portieren** (`model/`): Typen aus SPEC §9, Konstanten aus dem Prototyp, plus `validateRoute()` / `migrate()`-Stub. Tests: Round-Trip, Default-Route.
3. **Rendering-Engine isolieren** (`render/engine.ts`): Blob-Erzeugung, Shading, Grip-Kante, Tritt-Ring, Labels, Beta-Ketten — **deterministisch pro `id`** (gleiche `id` → gleicher Pfad). Tests: Snapshot des SVG-Pfads für die Fixture „Feingewicht" (SPEC Anhang B); Determinismus-Test.
4. **PNG-Export** (`render/export.ts`): Overlay serialisieren, über Foto auf Canvas (2×), Titelzeile. **Keine CSS-Variablen in SVG-Attributen** — Farben konkret setzen (SPEC §11-Hinweis). Test: Export wirft nicht, erzeugt Blob.
5. **Editor** (`editor/`): Pointer-Logik (add/move/select über `getScreenCTM().inverse()`), Werkzeugleiste, Griff-Panel. Verhalten exakt wie Prototyp.
6. **Seed-Generator** (`generator/seed.ts`): Regeln aus SPEC §12 1:1 portieren. Test: „7a" liefert im Schnitt kleinere Griffe & größere Abstände als „5a"; Ergebnis ist editierbar (kein Read-only-Flag).
7. **Storage** (`storage/db.ts`): IndexedDB-Wrapper (put/getAll/delete). Blockierter Storage → Fehler wird abgefangen, App stürzt nicht ab (SPEC NFR-06). Test mit fake-indexeddb.
8. **UI-Verdrahtung** (`ui/`): Meta-Leiste, Library-Drawer, Toast, Foto-Upload+Kompression (≤1400 px, JPEG ~0.82). App-Boot in `ui/app.ts`.
9. **PWA** (`pwa/registerSW.ts` + Plugin-Config): Manifest & Icons nach `public/`, Precache konfigurieren.
10. **Abschluss:** README aktualisieren (dev/build/test/preview, Hosting/Install), `CHANGELOG` „M0 refactor" anlegen.

### Guardrails (nicht verletzen)
- Rendering/UX **nicht** verschlechtern — im Zweifel gilt das Prototyp-Verhalten.
- **Offline-First:** kein Runtime-Fetch nach außen; Build-Output darf keine externen Requests stellen.
- **KI-Code kommt in M0 nicht dran** (`src/ai/` bleibt leer/ungenutzt); die App muss ohne es voll laufen.
- Datenmodell aus SPEC §9 ist die Wahrheit; Schema-Änderungen nur mit Migrationspfad.
- Barrierefreiheit & `prefers-reduced-motion` beibehalten (SPEC NFR-04).

### Definition of Done (M0)
- [ ] `npm run build` erzeugt statischen Output ohne externe Runtime-Requests (im Netzwerk-Tab verifiziert).
- [ ] `npm run test` grün; Engine hat Snapshot- + Determinismus-Test; Seed-, Storage-, Model-Tests vorhanden.
- [ ] Alle im Prototyp mit ✅ markierten Requirements (SPEC §7) funktionieren unverändert.
- [ ] Fixture „Feingewicht" (SPEC Anhang B) lädt, rendert und exportiert korrekt.
- [ ] PWA installierbar, App nach erstem Laden offline nutzbar (inkl. gespeicherter Routen).
- [ ] Code entlang §14.2 strukturiert; keine Datei > ~300 Zeilen ohne guten Grund.

### Arbeitsweise
- Arbeite in kleinen Commits entlang der Schritte oben. Pro Commit: kurze Message mit Zweck + betroffenen Requirement-IDs (z. B. `FR-EDIT-02`).
- **Bevor du groß umbaust:** skizziere mir kurz Projektstruktur + Abhängigkeiten und warte auf mein OK. Danach arbeite die Schritte eigenständig ab und zeig mir nach jedem größeren Schritt Diff + Testergebnis.
- Wenn etwas in SPEC.md unklar oder widersprüchlich ist: frag nach, statt zu raten.

Leg los mit Schritt 1 (Projekt-Setup) und der Struktur-Skizze.

--- PROMPT END ---

---

## Danach (Ausblick)
Ist M0 grün, sind die Folge-Meilensteine analog anstoßbar — jeweils mit denselben Guardrails und Verweis auf die Requirement-IDs:

| Nächster Prompt | Inhalt | Requirements |
|---|---|---|
| Kickoff M1 | Beta-Modus als Werkzeug, Undo/Redo, Sidepull-Richtung, Duplizieren, JSON-Backup | FR-BETA-04, FR-EDIT-08/09, FR-DATA-02/04 |
| Kickoff M2 | Zwei-Punkt-Kalibrierung, cm-Skala, Reach-/Morpho-Check, Grad-Konsistenz | FR-WALL-06 |
| Kickoff M3 | SW-Update-Hinweis, echte Icons, Install-Flow, Griffliste-CSV | FR-PWA-03, FR-EXP-02 |
| Kickoff M4 | KI-Setter online (Claude API, JSON-Schema, Proxy, opt-in) | FR-GEN-05, SPEC §13 |

Sag Bescheid, wenn ich dir M1–M4 ebenfalls als paste-fertige Prompts ausschreiben soll.
