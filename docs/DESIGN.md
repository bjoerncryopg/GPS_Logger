# GPS Logger – Design

Dieses Dokument beschreibt das visuelle und interaktive Design der
Multiplattform-App. Es ist die verbindliche Referenz für neue Bildschirme,
Komponenten und native Ableger, damit sich GPS Logger auf Android, iOS,
Windows, macOS, Linux und im Web wie dieselbe App anfühlt.

## 1. Designidee

**Ein ruhiges Instrumentenpanel für unterwegs.**

GPS Logger soll nicht wie ein überladenes Dashboard wirken, sondern wie ein
präzises Messgerät:

- große, sofort lesbare Koordinaten,
- ein klarer primärer Handlungsimpuls,
- Status immer sichtbar,
- keine Dekoration ohne Funktion,
- Vertrauen durch Transparenz statt durch Marketing-Sprache.

Die Bildsprache stammt aus Nachtfahrt, Kartenmaterial und Satellitenringen:
tiefes Marineblau, feine Linien, ein leuchtendes Mint für „Signal gefunden“.

## 2. Prinzipien

### Lokal-first sichtbar machen

Die App sagt an jeder relevanten Stelle, wo Daten liegen. Cloud ist ein
optionaler Bereich, kein versteckter Standard. Buttons benennen die Aktion
konkret: „Punkt speichern“, „GPX exportieren“, „Verlauf löschen“.

### Ein Blick genügt

Breiten- und Längengrad sind die größten Elemente der Oberfläche. Status,
Genauigkeit und Tracking-Zeit bleiben ohne Scrollen erkennbar.

### Touch zuerst, Maus gleichberechtigt

Alle Aktionen sind mindestens 46 px hoch. Auf schmalen Bildschirmen werden
Buttons vollbreit gestapelt, damit sie auch in Bewegung sicher getroffen
werden.

### Ehrliche Zustände

Die App unterscheidet sichtbar zwischen:

- Standortfreigabe ausstehend,
- Suche läuft,
- Standort ermittelt,
- Live-Tracking aktiv,
- Punkt wegen Genauigkeitsfilter nicht gespeichert,
- offline, aber lokal funktionsfähig,
- Cloud-Sync erfolgreich oder fehlgeschlagen.

Fehler erklären den nächsten sinnvollen Schritt, statt nur einen Code zu
zeigen.

## 3. Farbpalette

### Dark Mode (Standardidentität)

| Token | Wert | Verwendung |
| --- | --- | --- |
| `--bg` | `#080e1b` | App-Hintergrund |
| `--panel` | `rgba(17, 27, 45, .94)` | Karten und Panels |
| `--panel-2` | `#0c1525` | Metriken, Eingaben, Meldungen |
| `--line` | `#263650` | Rahmen und Trennlinien |
| `--text` | `#eef4ff` | Primärtext |
| `--muted` | `#9aabc4` | Sekundärtext |
| `--accent` | `#62e6b5` | Signal, Erfolg, primäre Aktion |
| `--accent-ink` | `#071710` | Text auf Mint |
| `--blue` | `#86b8ff` | Links, Code, Fokus |
| `--danger` | `#ff8d9a` | Fehler und destruktive Aktionen |

### Light Mode

Der helle Modus folgt automatisch `prefers-color-scheme: light`. Er nutzt
kühle Weiß- und Blautöne; Mint wird zu einem dunkleren Grün (`#087f5b`),
damit Text und Buttons ausreichenden Kontrast behalten.

### Farbregeln

- Mint bedeutet **aktiv, erfolgreich oder primär** – nicht Dekoration.
- Rot ist Fehlern und dem Löschen vorbehalten.
- Blau markiert Links, technische Hinweise und Fokus.
- Farbe ist nie die einzige Informationsquelle: Status besitzt immer Text.

## 4. Typografie

- **Schrift:** Systemschrift-Stack mit Inter als bevorzugter, aber nicht
  verpflichtender Schrift. Dadurch startet die App ohne Webfont-Download
  und fühlt sich auf jeder Plattform nativ an.
- **Koordinaten:** große, fette Darstellung mit `font-variant-numeric:
  tabular-nums`, damit sich Ziffern beim Tracking nicht verschieben.
- **Überschriften:** enge Laufweite (`letter-spacing: -.03em` bis `-.045em`)
  für einen technischen, kompakten Charakter.
- **Labels:** Versalien, klein und weit gesperrt – wie Beschriftungen auf
  einem Messgerät.
- **Fließtext:** mindestens `0.92rem`, Zeilenhöhe etwa `1.6`.

## 5. Layout

### Desktop und Tablet (über 900 px)

Zweispaltiges Raster:

```text
┌──────────────────────────────┬────────────────────┐
│ Aktuelle Position            │ Verlauf & Strecke  │
│ Koordinaten · Metriken       │                    │
│ Aktionen                     ├────────────────────┤
│                              │ Einstellungen      │
├──────────────────────────────┴────────────────────┤
│ Supabase-Sync / Datenschutz                       │
└───────────────────────────────────────────────────┘
```

Die Positionsanzeige bleibt der visuelle Schwerpunkt. Verlauf und
Einstellungen sind unterstützende Bereiche.

### Mobil (bis 900 px)

Alle Panels werden einspaltig in dieser Reihenfolge gezeigt:

1. Aktuelle Position
2. Verlauf & Strecke
3. Einstellungen
4. Supabase-Sync
5. Datenschutz

### Kleinmobil (bis 560 px)

- Koordinaten und Metriken einspaltig,
- Buttons vollbreit,
- Plattformzeile im Header ausgeblendet,
- sichere Abstände zu Notch und Home-Indikator über `safe-area-inset`.

## 6. Komponenten

### Panel

- Radius: `20px`
- 1-px-Rahmen in `--line`
- weicher, tiefer Schatten
- Innenabstand responsiv zwischen 18 und 28 px
- leichte Transparenz mit `backdrop-filter`, ohne Lesbarkeit zu opfern

### Metrik-Karte

- dunklere Innenfläche (`--panel-2`),
- Label oben, Wert darunter,
- große Koordinaten in eigener, dominanter Variante,
- Einheiten kleiner und gedämpft.

### Buttons

| Variante | Bedeutung | Beispiel |
| --- | --- | --- |
| Primär | wichtigste Aktion | Standort ermitteln, Anmelden |
| Sekundär | unterstützende Aktion | Tracking, GPX-Export |
| Ghost | neutrale Zusatzaktion | Kopieren, Karte, CSV |
| Danger | destruktive Aktion | Verlauf löschen |

Hover hebt Buttons nur um 1 px. Bei `prefers-reduced-motion` entfallen
Bewegungen vollständig.

### Statuspunkt

- Grau: bereit / ausstehend
- Mint mit Halo: Standort oder Tracking aktiv
- Rot mit Halo: Fehler

Der begleitende Text ist immer sichtbar und wird über `aria-live`
angekündigt.

### Verlaufseintrag

Jeder Eintrag zeigt Koordinaten, Zeit, Genauigkeit und Sync-Status. Die
Löschaktion ist ein separates, ausreichend großes Ziel und besitzt ein
aussagekräftiges `aria-label`.

### Formulare

- sichtbare Labels, keine Platzhalter als Label-Ersatz,
- Hilfetexte direkt am Feld,
- Passwortfeld mit dem Hinweis „Wird nicht gespeichert“,
- native Eingabetypen für E-Mail, URL, Zahl und Passwort.

## 7. Icon

Das App-Icon zeigt einen Mint-Standortpin vor konzentrischen
Satellitenringen auf tiefem Marineblau. Vier kurze Markierungen erinnern an
ein Fadenkreuz.

- `icons/icon.svg`: Standard-Icon mit abgerundeten Ecken
- `icons/icon-maskable.svg`: vollflächige Variante mit Sicherheitsabstand
  für Android-Masken

Für native Store-Builds werden daraus PNG-Größen für Android und iOS
exportiert. Das Motiv bleibt dabei unverändert.

## 8. Bewegung und Rückmeldung

- Übergänge dauern höchstens 150 ms.
- Kein pulsierender Dauer-Animationseffekt; der Status-Halo ist statisch.
- Erfolgs- und Fehlermeldungen erscheinen direkt unter den Aktionen.
- Tracking zeigt eine laufende Dauer in der Statuszeile.
- Installations- und Online-/Offline-Zustände werden textlich gemeldet.

## 9. Barrierefreiheit

- Semantische Regionen mit `aria-labelledby`
- Skip-Link zum Hauptinhalt
- sichtbarer Fokus-Ring
- `aria-live` für Status-, App- und Cloud-Meldungen
- ausreichende Touch-Ziele
- keine Information nur über Farbe
- Unterstützung für `prefers-reduced-motion`
- Layout ohne horizontales Scrollen bei schmalen Viewports
- Koordinaten dürfen umbrechen, statt abgeschnitten zu werden

## 10. Plattform-Anpassungen

| Plattform | Anpassung |
| --- | --- |
| Android | Maskable Icon, Installationsprompt, Safe Areas, Capacitor-Option |
| iOS/iPadOS | Apple-Web-App-Metadaten, Home-Bildschirm-Installation, Safe Areas |
| Windows | Installierbare PWA über Edge/Chrome, Tastaturbedienung |
| macOS | PWA im Dock, helles/dunkles Systemthema |
| Linux | PWA oder Web-App, Systemschriften |
| Web | Vollständige Funktion ohne Installation, HTTPS vorausgesetzt |

Plattformspezifische Unterschiede bleiben auf Installation, Berechtigungen
und native Fähigkeiten beschränkt. Informationsarchitektur und Designtokens
bleiben identisch.

## 11. Was bewusst nicht Teil des Designs ist

- keine Kartenkacheln als Dauer-Hintergrund, die vom Messwert ablenken,
- keine Werbung oder Gamification,
- keine versteckten Gesten für wichtige Aktionen,
- kein Login-Zwang vor der ersten Standortanzeige,
- keine erfundenen Beispielkoordinaten in der App-Oberfläche.

## 12. Weiterentwicklung

Geplante Design-Erweiterungen:

1. Routenkarte weiter verfeinern (Offline-Kacheln nur nach Datenschutz- und Lizenzprüfung)
2. Session-Detailseite mit Höhenprofil und Geschwindigkeit
3. PNG-Icon-Set für native Stores
4. Screenshots für README und Store-Einträge auf echten Geräten
5. optionale Kompassansicht, sobald Geräteorientierung zuverlässig
   und berechtigungskonform eingebunden werden kann


## 13. Karten- und Bedienoptimierung

- Die Karte ist ein zentrales, großes Element der Positionsansicht.
- Sie lädt erst nach ausdrücklicher Aktion, damit keine Kartenanfragen vor
  einer bewussten Entscheidung entstehen.
- Aktuelle Position, Genauigkeitskreis, Route, Start und Ende sind farblich
  und durch Popups unterscheidbar.
- Folgen, Zentrieren, Route zeigen und Vollbild sind große, beschriftete
  Touch-Ziele über der Karte.
- Manuelles Verschieben der Karte deaktiviert den Folgen-Modus, statt die
  Nutzerin oder den Nutzer zu „übersteuern“.
- Standard-, Topografie- und Satellitenebene sind über die Ebenensteuerung
  erreichbar.
- Auf kleinen Bildschirmen bleibt die Hauptaktionsleiste sticky am unteren
  Rand erreichbar; eine Schnellnavigation verbindet Position, Verlauf,
  Einstellungen und Cloud.
