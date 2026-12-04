# Hosting auf Cloudflare (HTTPS-Test auf dem Handy)

Setline ist rein statisch. Cloudflare Workers liefert nur den Ordner `dist/` aus
(`wrangler.jsonc`, kein Server-Code). „Workers Builds“ baut und veröffentlicht bei jedem
Push auf `main`, auch aus dem privaten Repository.

## Einmalig einrichten

1. Bei [Cloudflare](https://dash.cloudflare.com) anmelden bzw. ein kostenloses Konto anlegen.
2. **Workers & Pages → Create application → GitHub** wählen. Der Cloudflare-App auf GitHub
   nur Zugriff auf `routesetter-app` geben („Only select repositories“).
3. Repository wählen und eintragen:

   | Feld | Wert |
   | --- | --- |
   | Project name | `setline` (muss zu `name` in `wrangler.jsonc` passen) |
   | Production branch | `main` |
   | Build command | `npm run build` |
   | Deploy command | `npx wrangler@4 deploy` |
   | Root directory | leer lassen |

4. **Save and Deploy.** Die Node-Version kommt aus `.nvmrc`.
5. Die Adresse steht danach in der Projektübersicht, in der Form
   `https://setline.<dein-subdomain>.workers.dev`.

## Auf dem Handy testen

1. Adresse öffnen. iPhone: Safari → Teilen → **Zum Home-Bildschirm**.
   Android: Chrome → **App installieren**.
2. Die installierte App einmal öffnen, Flugmodus einschalten, App neu starten.
3. Update-Test: etwas pushen, App öffnen. Der Banner „Neue Version verfügbar“ sollte
   erscheinen.

## Gut zu wissen

- **Die Adresse ist öffentlich.** Das Repository bleibt privat, aber wer den Link kennt,
  kann die App benutzen. Routen und Fotos liegen nur auf dem jeweiligen Gerät und werden
  nicht hochgeladen. `X-Robots-Tag: noindex` hält die Seite aus Suchmaschinen heraus,
  ist aber kein Zugriffsschutz.
- **Daten hängen an der Adresse.** Routen vom WLAN-Test oder von einer früheren Domain
  erscheinen unter der neuen Adresse nicht. Umziehen geht über den JSON-Export.
  Deshalb vor dem echten Einsatz die endgültige Domain festlegen.
- Response-Header stehen in `public/_headers`.
- Kosten: Das Ausliefern statischer Dateien ist laut Cloudflare kostenlos, der
  Gratis-Tarif enthält 3.000 Build-Minuten pro Monat (Stand 12/2026).
