# Gerätetest (von Hand)

Was die automatischen Tests nicht abdecken. Vor einer Version mit sichtbaren Änderungen
auf mindestens einem iPhone und einem Android-Gerät durchgehen, unter der HTTPS-Adresse
([deploy.md](deploy.md)). Die Version unten in der Bibliothek notieren.

- [ ] Installieren („Zum Home-Bildschirm“ / „App installieren“), Icon und Start sehen gut aus
- [ ] Flugmodus: installierte App startet, Routen sind da
- [ ] Foto mit der Kamera aufnehmen und aus der Mediathek wählen, hoch und quer
- [ ] Griffe mit dem Finger setzen und ziehen; Tippen verschiebt nichts
- [ ] Zwei Finger zoomen flüssig, ein Finger verschiebt die gezoomte Wand, dabei entsteht
      kein Griff; gezoomt gesetzte Griffe liegen genau unter dem Finger
- [ ] Foto bei 4× Zoom: noch scharf genug zum Setzen?
- [ ] Notch/Dynamic Island und Home-Leiste verdecken keine Bedienelemente
- [ ] Bildschirmtastatur: Routenname und Rolle lassen sich eingeben
- [ ] PNG, CSV und JSON öffnen das Teilen-Menü; das Bild ist lesbar
- [ ] JSON-Datei importieren
- [ ] App wegwischen mit ungespeicherter Änderung: Entwurf kommt zurück
- [ ] Nach einem Deploy erscheint „Neue Version verfügbar“, danach stimmt die Version
