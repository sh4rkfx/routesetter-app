# Setline → App Store (M6b)

Die Capacitor-8-Hülle ist vorbereitet: Xcode-Projekt unter `ios/` (Swift Package
Manager — kein CocoaPods nötig), App-Icons und Splash-Screens im Asset-Katalog,
Zweckbeschreibungen für Kamera/Fotos in der `Info.plist`, Exporte laufen nativ
über das Share-Sheet, Service Worker/Install-Button sind in der Shell deaktiviert.
Was bleibt, sind die Schritte, die nur mit Xcode + Apple-Konto gehen.

## Einmalige Voraussetzungen (dein Mac)

1. **Xcode** aus dem Mac App Store installieren, danach:
   ```bash
   sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
   sudo xcodebuild -license accept
   ```
2. **Node 24** im Projektordner: `nvm use` (liest `.nvmrc`). Capacitor 8 braucht
   Node ≥ 22.

## Build & lokaler Test

```bash
npm install
npm run native:sync   # baut dist/ und synct nach ios/
npm run native:open   # öffnet das Projekt in Xcode
```

In Xcode:
1. Target **App** → **Signing & Capabilities** → dein Team wählen.
2. **Bundle Identifier** prüfen: aktuell `de.johannesvollmer.setline`
   (aus `capacitor.config.ts`). Muss zu einer App-ID in deinem
   Apple-Developer-Konto passen — bei Änderung: in `capacitor.config.ts`
   anpassen und `npm run native:sync` erneut ausführen.
3. Simulator oder Gerät wählen → **Run**.

**Smoke-Test in der App:** Route seeden → speichern → App beenden und neu
starten (Route noch da?) → PNG-Export (natives Share-Sheet muss aufgehen) →
Flugmodus an und App starten (läuft offline).

## App Store einreichen

1. In **App Store Connect** eine neue App anlegen (Name „Setline",
   Bundle-ID von oben, Kategorie z. B. Sport).
2. Xcode: Gerät „Any iOS Device" → **Product → Archive** →
   **Distribute App → App Store Connect**.
3. Optional erst **TestFlight** (empfohlen: einmal selbst in der Halle testen).
4. Metadaten: Screenshots (6,7"- und 5,5"-Klasse reichen), Beschreibung,
   Datenschutz-Angabe: **„Daten werden nicht erhoben"** — die App hat keine
   Netzwerk-Calls, keine Accounts, kein Tracking (NFR-01/05).
5. Review-Hinweis (Guideline 4.2, „mehr als eine Website"): Setline ist ein
   Offline-Werkzeug mit Kamera-/Foto-Integration, lokaler Datenhaltung und
   nativem Teilen — kein verpackter Webauftritt. Ggf. im Review-Feld kurz
   erwähnen.

## Updates ausliefern

Web-Änderungen landen **nicht** automatisch in der iOS-App (der
Update-Banner gilt nur für die PWA). Stattdessen:

```bash
npm run native:sync
```

→ neues Archiv → neuer Upload. Versionsnummer in Xcode (oder
`ios/App/App.xcodeproj`) hochzählen.

## Assets neu generieren

Icon/Splash ändern sich in `tools/make-icons.mjs`:

```bash
npm run icons     # public/ + resources/ + Asset-Katalog in ios/
```

## Prozessor des Macs

Die installierte Xcode-Version muss zum Mac passen. Xcode-Versionen, die nur für Apple
Silicon gebaut sind, laufen auf einem Intel-Mac nicht („Bad CPU type“). Dann eine Version
verwenden, die Intel noch unterstützt, und mit `sudo xcode-select -s <Pfad>` auswählen.
