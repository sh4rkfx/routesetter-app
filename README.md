# Setline — Boulder Setter

[![CI](https://github.com/sh4rkfx/routesetter-app/actions/workflows/ci.yml/badge.svg)](https://github.com/sh4rkfx/routesetter-app/actions/workflows/ci.yml)

Werkzeug für Routensetzer als Offline-PWA: Wandfoto überlagern, Griffe und Tritte setzen,
Beta planen, als Bild teilen. Nach dem ersten Laden läuft alles **ohne Netz**, die App
stellt keine Anfragen an fremde Server (NFR-01).

- Briefing und Anforderungen: [setline-SPEC.md](setline-SPEC.md)
- Änderungen je Version: [CHANGELOG.md](CHANGELOG.md)
- Ursprünglicher Single-File-Prototyp (Referenz): [prototype/](prototype/)

## Was die App kann

- **Wand:** Foto aufnehmen oder wählen (automatisch auf ≤ 1400 px komprimiert) oder ohne
  Foto auf dem T-Nut-Raster setzen; zoomen (bis 4×) und verschieben mit zwei Fingern,
  Trackpad oder Tastatur
- **Griffe:** tippen, ziehen, Form, Größe, Rolle und Sidepull-Zugrichtung ändern;
  Schnellwerkzeuge in der Leiste, 7 Griff- und 3 Tritt-Formen im Griff-Panel; 8 Grad-Farben,
  Wandwinkel und Stil
- **Beta:** Hand (LH/RH) und Reihenfolge pro Griff, farbige Bewegungslinie, Beta-Modus
  zum Antippen in Reihenfolge
- **Maßstab und Check:** Zwei-Punkt-Kalibrierung (frontales Foto vorausgesetzt),
  Zugweiten in cm, Reach-/Morpho-Warnung, Grad-Konsistenz-Hinweise
- **Vorschlag:** regelbasierter Offline-Generator nach Grad und Wandwinkel
- **Bibliothek:** speichern, laden, duplizieren, löschen mit Rückgängig, Mini-Vorschau
- **Teilen:** PNG (2×, mit Titelzeile), Griffliste als CSV, Route als JSON sichern und
  importieren; auf dem Handy über das System-Teilen-Menü
- **Undo/Redo** (50 Schritte), Update-Hinweis bei neuer Version, Installation auf dem
  Startbildschirm

## Schnellstart

Voraussetzung: **Node 24 LTS** (mindestens 22.12). Mit nvm liest `nvm use` die Version
aus `.nvmrc`.

```bash
nvm use
npm install
npm run dev
```

Der Dev-Server läuft unter <http://localhost:5173>. Zum Testen am Handy im selben WLAN
`npm run dev -- --host` starten und die angezeigte Netzwerk-Adresse öffnen (ohne HTTPS
gibt es dort weder Installation noch Offline-Modus).

## Befehle

| Befehl | Zweck |
| --- | --- |
| `npm run dev` | Dev-Server |
| `npm run build` | Typecheck und statischer Build nach `dist/` inkl. Service Worker |
| `npm run preview` | Production-Build lokal ausliefern |
| `npm run check` | Lint, Format, Typecheck, Unit-Tests mit Abdeckung |
| `npm test` / `npm run test:watch` | nur Unit-Tests, einmalig / laufend |
| `npm run test:e2e` | Browser-Tests gegen den Production-Build |
| `npm run format` | Prettier anwenden |
| `npm run icons` | App-Icons und Store-Grafiken neu erzeugen |
| `npm run native:sync` / `native:open` | iOS-Hülle aktualisieren / in Xcode öffnen |

## Tests

| Ebene | Werkzeug | Prüft |
| --- | --- | --- |
| Unit und Verdrahtung (`tests/`) | Vitest, happy-dom, fake-indexeddb | Modell, Rendering (Snapshot), Generator, Speicher und Migration, Export, App-Start gegen das echte Markup |
| Browser (`e2e/`) | Playwright mit Google Chrome, Desktop und 375 px | Setzen, Ziehen, Speichern, Entwurf, PNG-Export, Offline-Start, Layout, Konsolenfehler, externe Requests |
| Gerät (von Hand) | [docs/testing.md](docs/testing.md) | Kamera, Teilen, Installation auf iPhone und Android |

- Die Browser-Tests brauchen ein installiertes **Google Chrome**, es wird kein eigener
  Browser heruntergeladen.
- Für die Abdeckung gelten Untergrenzen (`vite.config.ts`); der Bericht liegt nach
  `npm run check` in `coverage/`.
- Die CI führt bei jedem Push auf `main` und bei Pull Requests beide Ebenen aus.

## Versionierung

[Semantic Versioning](https://semver.org/lang/de/). Vor 1.0.0 gilt: *minor* für neue
Funktionen, *patch* für Korrekturen. 1.0.0 folgt, wenn die App auf echten Geräten
abgenommen ist. Die laufende Version samt Commit steht in der App unten in der
Bibliothek.

**Neue Version veröffentlichen:**

1. Änderungen in [CHANGELOG.md](CHANGELOG.md) unter „Unreleased“ eintragen und committen.
2. Version erhöhen (`patch`, `minor` oder `major`):

   ```bash
   npm version minor
   ```

   Das führt alle Tests aus, setzt die Version in `package.json`, im Changelog und im
   iOS-Projekt (inkl. Build-Nummer), committet und legt den Tag `vX.Y.Z` an.
3. Hochladen:

   ```bash
   git push --follow-tags
   ```

Der Tag startet den Release-Workflow: erneut testen, dann ein GitHub-Release mit den
Changelog-Notizen und dem Web-Build als ZIP.

## Hosting und Installation

Vorbereitet ist Cloudflare mit automatischem Deploy bei Push auf `main`:
[docs/deploy.md](docs/deploy.md). Jeder andere statische Host für `dist/` geht auch;
HTTPS ist Pflicht für den Service Worker.

Am Handy die Seite öffnen und **„Zum Home-Bildschirm“** (iPhone, Safari) bzw.
**„App installieren“** (Android, Chrome) wählen.

## Daten

- Alles liegt **lokal auf dem Gerät** (IndexedDB) und hängt an der Adresse der App.
  Umzug oder Sicherung per JSON-Export.
- Ungespeicherte Änderungen werden als **Entwurf** gesichert und beim nächsten Start
  wiederhergestellt.
- Importierte JSON-Dateien werden strikt geprüft; beschädigte Einträge erscheinen
  markiert und blockieren die Bibliothek nicht.

## Bedienung per Tastatur

| Taste | Wirkung |
| --- | --- |
| Tab / Enter | Griff fokussieren / auswählen |
| Pfeiltasten (+ Umschalt) | ausgewählten Griff verschieben (fein / grob) |
| Entf / Rücktaste | ausgewählten Griff löschen (mit Rückgängig) |
| Esc | Panel, Kalibrierung, Beta-Modus oder Bibliothek schließen |
| Strg/Cmd + Z, + Umschalt / Strg+Y | Rückgängig / Wiederholen |
| Strg/Cmd + S | Speichern |
| + / − / 0 | Wand zoomen / ganze Wand zeigen |
| Strg/Cmd + Mausrad, Trackpad spreizen | am Zeiger zoomen; Mausrad allein verschiebt die gezoomte Wand |

## Projektstruktur (SPEC §14.2)

```
src/
  model/      Typen (SPEC §9), Konstanten, Validierung/Migration, Kalibrierung, Checks
  render/     Engine (Griffe/Beta, SPEC §11), Geometrie, Zusatzebenen, PNG-Export
  editor/     Zeiger, Werkzeugleiste, Griff-Panel, Beta-Modus, Undo
  generator/  Offline-Seed-Generator (SPEC §12)
  storage/    IndexedDB (routes + drafts), JSON-Backup, CSV, Persistenz
  ui/         App-Start, Meta-Leiste, Bibliothek, Foto, Entwurf, Tastatur, Version
  pwa/        Service Worker, Update-Banner, Installation
  util/       Teilen/Download, Capacitor-Erkennung, Panels, Dateinamen
tests/        Unit-Tests, Fixture "Feingewicht" (SPEC Anhang B)
e2e/          Browser-Tests
tools/        Icon-Erzeugung, Release-Helfer
public/       Manifest, Icons, Response-Header
ios/          Capacitor-8-Hülle
docs/         Deploy, iOS, Gerätetest
```

## Roadmap

- **M4 — KI-Setter** (online, Claude API über einen Proxy, opt-in; SPEC §13): Entscheidung
  zum Proxy offen
- **M6a — Play Store** (Trusted Web Activity): braucht die endgültige HTTPS-Domain mit
  `assetlinks.json`
- **M6b — App Store:** Capacitor-Hülle vorbereitet, Signieren und Upload offen
  ([docs/ios.md](docs/ios.md))
- Ideen: mehrere Routen pro Wandfoto, reproduzierbarer
  Generator, Suche und Filter in der Bibliothek
