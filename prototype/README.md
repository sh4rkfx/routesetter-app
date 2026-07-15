# Setline — Boulder Setter (v1)

Offline-Routensetzer: Wandfoto überlagern, Griffe & Tritte setzen, Beta planen, als Bild teilen.
Alles läuft **ohne Server** — keine externen Abhängigkeiten, keine Internetverbindung nötig (außer beim ersten Laden).

## Dateien
| Datei | Zweck |
|---|---|
| `index.html` | Die komplette App (HTML + CSS + JS in einer Datei) |
| `manifest.webmanifest` | Macht die App installierbar (Name, Icons, Farben) |
| `sw.js` | Service Worker — cached alles für echten Offline-Betrieb |
| `icon-192.png`, `icon-512.png` | App-Icons (Platzhalter, gern ersetzen) |

## Sofort testen (lokal)
Service Worker & „Installieren" brauchen `http(s)://`, nicht `file://`. Einfachster Weg:

```bash
cd setline
python3 -m http.server 8080
# dann im Browser: http://localhost:8080
```

Nur die App ausprobieren geht auch per Doppelklick auf `index.html` — dann ohne Installier-/Offline-Feature.

## Als PWA installieren (in der Halle offline nutzen)
1. `setline/` auf einen Static-Host legen (Netlify Drop, GitHub Pages, Cloudflare Pages, eigener Webspace).
2. Seite am Handy öffnen → Browser-Menü → **„Zum Startbildschirm hinzufügen"**.
3. Einmal mit Netz laden — danach läuft alles offline, inkl. gespeicherter Routen.

Gespeichert wird lokal auf dem Gerät (IndexedDB). Zum Teilen: **Export als PNG**.

## Was v1 kann
- Wandfoto aufnehmen/hochladen, automatisch komprimiert, als Overlay-Hintergrund
- Griffe & Tritte tippen, ziehen, Form/Größe/Rolle ändern, löschen
- 7 Griff- + 3 Tritt-Formen, 8 Grad-Farben, Wandwinkel & Stil
- Beta: pro Griff Hand (LH/RH) + Reihenfolge → farbige Bewegungslinie
- **Seed-Generator** (regelbasiert, offline): schlägt nach Grad/Winkel eine Griff-Leiter vor, die du anpasst
- Speichern / Laden / Duplizieren, PNG-Export mit Titelzeile

## Roadmap (nächste Schritte)
- **v2 – KI-Setter (online):** „Feingewicht"-Qualität automatisch, via Claude-API. Läuft nur mit Netz — daher als Zuhause-/Planungs-Feature, Ergebnis wird gespeichert und offline weiterbearbeitet.
- **Kalibrierung:** zwei Punkte am Foto antippen (bekannter Abstand) → echte cm-Positionen & Reach-Warnungen (Morpho-Check).
- **Griff-Inventar:** eigene Marken/Sets hinterlegen, damit der Generator nur real verfügbare Griffe vorschlägt.
- **Grad-Konsistenz-Check:** Abstände/Größen gegen ein Grad-Profil prüfen und Ausreißer markieren.
- **Beta-Modus als eigenes Werkzeug:** Griffe in Reihenfolge antippen statt einzeln über das Panel.
