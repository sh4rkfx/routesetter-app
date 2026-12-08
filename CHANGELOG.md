# Changelog

Das Format folgt [Keep a Changelog](https://keepachangelog.com/de/1.1.0/), die Versionen
[Semantic Versioning](https://semver.org/lang/de/). Neues kommt unter „Unreleased“;
`npm version` macht daraus den Abschnitt der neuen Version.

## [Unreleased]

## [0.10.0] — 2026-12-08

### Neu
- Wand zoomen und verschieben (FR-EDIT-10): zwei Finger spreizen, Trackpad, Strg/⌘ +
  Mausrad oder Tasten + − 0; ein Finger verschiebt die gezoomte Wand. Der Knopf
  „Ganze Wand“ erscheint nur gezoomt. Die Ansicht wird nicht gespeichert.

### Geändert
- Ein Griff erscheint jetzt beim Loslassen statt beim Aufsetzen des Fingers, damit eine
  Zoom-Geste keinen Griff setzt. Ebenso wirken Tipps im Beta- und Kalibrier-Modus erst
  beim Loslassen.

## [0.9.1] — 2026-12-04

### Sicherheit
- Entwicklungswerkzeuge mit gemeldeten Sicherheitslücken aktualisiert: `cross-spawn` 7.1.2,
  `terser` 5.51.4 und `tar` 8.1.2. Die App selbst war nicht betroffen.
- `tar` 8 wird für `@capacitor/cli` per `overrides` erzwungen, weil Capacitor noch Version 7
  verlangt. Der Eintrag kann weg, sobald Capacitor selbst `tar` ab 8.0.2 nutzt.

## [0.9.0] — 2026-12-04

Erste versionierte Ausgabe. Enthält alle unten beschriebenen Meilensteine.

### Neu
- Versionierung: Version und Commit stehen unten in der Bibliothek; `npm version`
  pflegt Changelog, iOS-Versionsnummer und Git-Tag, ein Tag erzeugt ein GitHub-Release.
- Browser-Tests (Playwright, Desktop und Handy-Format) inklusive Offline-Start;
  Abdeckungs-Untergrenzen für die Unit-Tests.
- Hosting auf Cloudflare vorbereitet ([docs/deploy.md](docs/deploy.md)).
- CI: `actions/checkout` und `actions/setup-node` auf v7.

### Behoben
- Handy: „JSON importieren“ war in der Bibliothek abgeschnitten.
- Der Arbeitsbereich konnte sich beim Einfahren eines Panels dauerhaft verschieben.

## Vor der Versionierung: Wartungs-Update (2026-11-18) — Toolchain, Robustheit, UI

### Toolchain & Sicherheit
- **Node 24 LTS** (`.nvmrc`, `engines >=22.12`) statt des seit 04/2025 nicht mehr
  gepflegten Node 18. Vite 8, Vitest 5, happy-dom 21, ESLint 10 (Flat Config mit
  typbasierten Promise-Regeln), TypeScript 6.0, Prettier 3.10, Capacitor 8.
- Kritische Advisories behoben: `@capacitor/ios` (Remote-Content am App-Origin),
  `happy-dom` (VM-Escape), `vitest`/`tinypool`, `sharp`/libvips u. a.
  Laufzeit-Abhängigkeiten: 0 Lücken. Verbleibend nur `picomatch` (ReDoS, kein
  gepatchter Release; nur über präparierte Glob-Muster im Build ausnutzbar).
- iOS-Projekt mit Capacitor 8 neu erzeugt (Swift Package Manager — kein CocoaPods);
  Kamera-/Foto-Zweckbeschreibungen ergänzt (ohne sie stürzte die App beim ersten
  Kamerazugriff ab und wäre im Review abgelehnt worden).
- CI (GitHub Actions): Lint, Format, Typecheck, Tests, Build, Prüfung auf externe URLs.

### Robustheit
- **Sicherheitslücke geschlossen:** präparierte JSON-Importe konnten über das Foto-
  oder Grad-Feld HTML/Script in die Bibliothek einschleusen.
- **Entwurfs-Sicherung**: ungespeicherte Arbeit überlebt App-Abbrüche (Schema v2,
  Migration additiv).
- IndexedDB: Speichern konnte bei vollem Speicher ewig hängen; verlorene
  Verbindung (iOS nach Hintergrund) wird automatisch wiederhergestellt;
  beschädigte Datensätze blockieren die Bibliothek nicht mehr.
- Undo-Historie kopiert das Foto nicht mehr bei jedem Schritt (~25 MB gespart).
- Ziehen: Griffe springen nicht mehr unter den Finger, Tippen verschiebt nicht
  mehr still, abgebrochene Gesten werden zurückgesetzt.
- Foto: Dekodierung abseits des Hauptthreads, verständliche Meldung bei nicht
  lesbaren Formaten (z. B. HEIC), Maßstab wird bei Fotowechsel zurückgesetzt.
- PNG-Export: Labels in der App-Schrift statt Times, lesbare Titelzeile unter
  dem Bild, Labels werden nicht mehr von Nachbargriffen verdeckt; sichere
  Dateinamen.

### UI
- Handy-Layout: Wand liegt nie mehr unter den Leisten, Kopfzeile passt auf
  375 px, alle sieben Griff-Formen erreichbar, Touch-Ziele ≥ 42 px.
- Tastatur-Bedienung, sichtbarer Fokus, Screenreader-Zustände (aria-pressed,
  inerte geschlossene Panels), Safe-Area für Notch/Dynamic Island.
- Bibliothek mit Mini-Topo-Vorschau, Farbmarke und Rückgängig beim Löschen.
- Rückgängig-Hinweise statt Bestätigungsdialoge; Modus-Hinweis im Beta-Werkzeug.
- Eigenes Maskable-Icon für Android.

## M6b — App-Store-Vorbereitung (Capacitor) (2026-07-17)

### Neu
- **Capacitor-6-Shell** für iOS: Xcode-Projekt unter `ios/`,
  `capacitor.config.ts` (appId `de.johannesvollmer.setline`),
  `npm run native:sync` / `native:open`.
- **Nativer Export-Pfad**: In der Shell laufen PNG/JSON/CSV über die
  Filesystem+Share-Plugins (WKWebView kann keine Blob-Downloads); Erkennung
  über die injizierte Runtime — der Web-Build bleibt Capacitor-frei.
- **Shell-Guards**: kein Service Worker, kein Update-Banner, kein
  Install-Button in der nativen App (Updates kommen über den Store).
- **Store-Assets**: `npm run icons` erzeugt zusätzlich `resources/`
  (1024er-Icon ohne Alpha + Splash hell/dunkel); Asset-Katalog in `ios/`
  ist bereits generiert.
- **Anleitung** für die verbleibenden Xcode-/App-Store-Schritte:
  [docs/ios.md](docs/ios.md).

## M5 — Mobile Härtung (2026-07-17)

Vorbereitung der Store-Portierung (Android/iOS); M4 (KI-Setter) bewusst
zurückgestellt.

### Neu
- **Persistent Storage**: nach dem ersten Speichern wird
  `navigator.storage.persist()` angefordert — schützt IndexedDB-Routen vor
  Speicher-Räumung (v. a. Safari/iOS).
- **Teilen statt Download auf dem Handy**: PNG/JSON/CSV öffnen auf
  Touch-Geräten das System-Share-Sheet (Web Share API) — direkt ans
  Setter-Team; am Desktop bleibt der Download. Gemeinsame Abstraktion
  `util/download.ts`, zugleich Andockpunkt für den Capacitor-Wrapper (M6b).

### Ausblick
- M6a: Play Store via Trusted Web Activity (braucht feste HTTPS-Domain +
  assetlinks.json), M6b: App Store via Capacitor.

## M3 — PWA-Politur (2026-07-17)

### Neu
- **Update-Hinweis** (FR-PWA-03): Wartet ein neuer Service Worker, erscheint ein
  abweisbarer Banner „Neue Version verfügbar" mit „Neu laden"; ✕ verschiebt das
  Update auf den nächsten Start. End-to-End über den Preview-Build verifiziert.
- **Echte App-Icons**: generiert aus dem Engine-Blob-Algorithmus (drei organische
  Griffe + Beta-Punktlinie), `npm run icons` erzeugt 512/192 + apple-touch-icon;
  Favicon-/Apple-Touch-Links in `index.html`.
- **Install-Flow**: „App installieren"-Button in der Bibliothek, sobald der
  Browser `beforeinstallprompt` liefert (Chromium); iOS weiterhin über
  „Zum Startbildschirm hinzufügen" (README).
- **Griffliste-CSV** (FR-EXP-02): Export über die Bibliothek — Label, Typ, Form,
  Position (cm bei gesetztem Maßstab, sonst %), Größe, Rolle, Beta, Hand.
  Deutsches Excel-Format (Semikolon, Dezimalkomma, BOM).

## M2 — Kalibrierung & Grad-Check (2026-07-17)

### Neu
- **Zwei-Punkt-Kalibrierung** (FR-WALL-06): „Maßstab"-Button in der Meta-Leiste —
  zwei Punkte mit bekanntem Abstand tippen, cm eingeben → echte cm-Skala.
  Punkte sind normalisiert gespeichert (überleben Foto-Ersetzen), Änderung ist
  undo-bar. Annahme: frontal fotografiert (keine Perspektivkorrektur).
- **cm-Skala**: Maßstabsbalken unten links im Overlay (runde Werte ~20 % der
  Breite), landet mit im PNG-Export.
- **Reach-/Morpho-Check**: „Check"-Toggle zeigt Zugweiten in cm entlang der
  Beta-Reihenfolge; Färbung relativ zur Referenz-Körpergröße (Default 170 cm):
  weit > 65 %, Morpho-Verdacht > 75 %.
- **Grad-Konsistenz-Check**: §12-Seed-Formeln rückwärts — Griffgröße, Zuglänge
  und Zuganzahl vs. Grad-Erwartung, max. 3 Hinweise inkl. passenderem Grad.
  Läuft auch ohne Maßstab (normalisierte Einheiten).
- **Ergebnis-Sheet** am Check-Toggle: Reach-Zusammenfassung, auffällige
  Einzelzüge, Grad-Hinweise, Körpergrößen-Eingabe.

### Schema (additiv, keine Migration nötig)
- `Route.calib { ax, ay, bx, by, cm }` und `Route.bodyHeight` — beide optional,
  alte Routen und JSON-Backups bleiben gültig.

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
