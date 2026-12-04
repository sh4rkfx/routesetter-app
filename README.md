# Setline — Boulder Setter

Offline-Routensetzer als PWA: Wandfoto überlagern, Griffe & Tritte setzen, Beta planen, als Bild teilen.
Läuft nach dem ersten Laden **vollständig offline** — keine externen Laufzeit-Abhängigkeiten (NFR-01).

Verbindliches Briefing: [setline-SPEC.md](setline-SPEC.md). Der ursprüngliche Single-File-Prototyp
liegt als Referenz in [prototype/](prototype/).

## Entwicklung

Voraussetzung: **Node 24 LTS** (mind. 22.12). Mit nvm: `nvm install` liest die
Version aus `.nvmrc`, danach im Projektordner `nvm use`.

```bash
npm install
npm run dev        # Dev-Server (http://localhost:5173)
npm run test       # Vitest (Engine-Snapshot, Seed, Storage, Modell, Export)
npm run build      # Typecheck + statischer Build nach dist/ (inkl. Service Worker)
npm run preview    # Production-Build lokal serven (http://localhost:4173)
npm run lint       # ESLint (inkl. typbasierter Promise-Regeln)
npm run check      # Lint + Format-Check + Typecheck + Tests (wie die CI)
```

## Projektstruktur (SPEC §14.2)

```
src/
  model/      Typen (SPEC §9), Konstanten, Validierung/Migration, Kalibrierung, Checks
  render/     Engine (Griffe/Beta, SPEC §11), Blob-Geometrie, Zusatzebenen, PNG-Export
  editor/     Zeiger (add/move/select), Werkzeugleiste, Griff-Panel, Beta-Modus, Undo
  generator/  Offline-Seed-Generator (SPEC §12)
  storage/    IndexedDB (Schema v2: routes + drafts), JSON-Backup, CSV, Persistenz
  ui/         App-Boot, Meta-Leiste, Bibliothek, Foto-Pipeline, Entwurf, Tastatur, Toast
  pwa/        Service Worker + Update-Banner, Install-Flow
  util/       Teilen/Download, Capacitor-Erkennung, Panels, Dateinamen
  ai/         leer — KI-Setter kommt in M4 (SPEC §13)
tests/        Vitest + happy-dom; Fixture "Feingewicht" (SPEC Anhang B)
public/       manifest.webmanifest, Icons
ios/          Capacitor-8-Hülle (siehe docs/ios.md)
```

## Hosting & Installation (PWA)

1. Eingerichtet ist Cloudflare mit Auto-Deploy bei Push: Anleitung in
   [docs/deploy.md](docs/deploy.md). Jeder andere Static-Host für `dist/` geht auch.
   HTTPS ist Pflicht für den Service Worker.
2. Seite am Handy öffnen → Browser-Menü → **„Zum Startbildschirm hinzufügen"**.
3. Einmal mit Netz laden — danach läuft alles offline, inkl. gespeicherter Routen.

Gespeichert wird lokal auf dem Gerät (IndexedDB). Zum Teilen: **Export als PNG**.

## Was die App kann

- Wandfoto aufnehmen/hochladen, automatisch komprimiert (≤1400 px, JPEG), als Overlay-Hintergrund
- Ohne Foto: T-Nut-Raster-Schema
- Griffe & Tritte tippen, ziehen, Form/Größe/Rolle ändern, löschen
- 7 Griff- + 3 Tritt-Formen, 8 Grad-Farben, Wandwinkel & Stil
- Beta: pro Griff Hand (LH/RH) + Reihenfolge → farbige Bewegungslinie;
  **Beta-Modus** als Werkzeug (Griffe in Reihenfolge antippen)
- **Undo/Redo** (50 Schritte, auch per Strg/Cmd+Z), Sidepull-Zugrichtung drehbar
- Seed-Generator (regelbasiert, offline): schlägt nach Grad/Winkel eine Griff-Leiter vor
- Speichern / Laden / Löschen / **Duplizieren** (IndexedDB), PNG-Export (2×) mit Titelzeile,
  **JSON-Backup** (Export/Import)
- **Zwei-Punkt-Kalibrierung** → cm-Skala im Topo und Export (Annahme: frontales Foto)
- **Check-Ansicht**: Zugweiten in cm, Reach-/Morpho-Warnung (Referenz-Körpergröße
  einstellbar), Grad-Konsistenz-Hinweise nach den §12-Regeln
- **Griffliste als CSV** (cm oder %, deutsches Excel-Format), Update-Hinweis bei
  neuer App-Version, Install-Button (Chromium) bzw. „Zum Startbildschirm
  hinzufügen" (iOS), echte App-Icons (`npm run icons` regeneriert sie)
- Mobile: Exporte öffnen das **System-Share-Sheet** (Android/iOS), gespeicherte
  Routen sind gegen Speicher-Räumung geschützt (Persistent Storage)

## Bedienung per Tastatur

| Taste | Wirkung |
|---|---|
| Tab / Enter | Griff fokussieren / auswählen |
| Pfeiltasten (+ Umschalt) | ausgewählten Griff verschieben (fein / grob) |
| Entf / Rücktaste | ausgewählten Griff löschen (mit Rückgängig) |
| Esc | Panel, Kalibrierung, Beta-Modus oder Bibliothek schließen |
| Strg/Cmd + Z, + Umschalt / Y | Rückgängig / Wiederholen |
| Strg/Cmd + S | Speichern |

## Datensicherheit

- Ungespeicherte Änderungen werden laufend als **Entwurf** gesichert und nach einem
  Absturz oder wenn das Handy die App im Hintergrund beendet hat, beim Start
  wiederhergestellt.
- Importierte JSON-Dateien werden strikt geprüft; beschädigte Einträge in der
  Bibliothek erscheinen markiert und lassen sich löschen, statt die Liste zu blockieren.
- Löschen von Griffen und Routen sowie „Seed“ über bestehende Griffe sind per
  **Rückgängig** im Hinweis umkehrbar.

## Roadmap

- **M4 — KI-Setter** (online, Claude API + Proxy, opt-in; SPEC §13)
- **M6a — Play Store**: Trusted Web Activity (Bubblewrap/PWABuilder); braucht
  feste HTTPS-Domain mit `assetlinks.json`
- **M6b — App Store**: vorbereitet — Capacitor-Shell unter `ios/`, nativer
  Share-Pfad, Assets generiert; verbleibende Xcode-/Upload-Schritte siehe
  [docs/ios.md](docs/ios.md)
