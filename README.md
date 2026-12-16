<div align="center">

<img src="icons/icon.svg" alt="GPS Logger Logo" width="112" height="112">

# GPS Logger

### Deine Position. Deine Daten. Auf jeder Plattform.

Eine installierbare Multiplattform-App zum Anzeigen, Aufzeichnen und Exportieren
von GPS-Koordinaten – **lokal-first**, offline-fähig und optional mit
benutzerbezogener Supabase-Synchronisierung.

[![Plattformen](https://img.shields.io/badge/Plattformen-Android%20%7C%20iOS%20%7C%20Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20Web-62e6b5?style=for-the-badge)](#plattformen)
[![PWA](https://img.shields.io/badge/PWA-installierbar-86b8ff?style=for-the-badge)](#installation-als-app)
[![Datenschutz](https://img.shields.io/badge/Datenschutz-lokal--first-62e6b5?style=for-the-badge)](#datenschutz--sicherheit)

[Features](#features) · [Plattformen](#plattformen) · [Schnellstart](#schnellstart) ·
[Supabase](#optionale-supabase-synchronisierung) · [Design](docs/DESIGN.md) ·
[Roadmap](#roadmap)

</div>

---

## Warum GPS Logger?

GPS Logger macht aus der ursprünglichen Browser-Standortanzeige eine echte,
installierbare App – ohne App-Store-Zwang und ohne die Kontrolle über die
eigenen Standortdaten abzugeben.

- **Ein Codebestand für alle Plattformen:** Progressive Web App (PWA) plus
  vorbereitete Capacitor-Konfiguration für native Android- und iOS-Builds.
- **Lokal-first:** Punkte werden standardmäßig nur auf dem eigenen Gerät
  gespeichert.
- **Offline-fähig:** Die App-Oberfläche wird per Service Worker gecacht.
- **Offene Exporte:** GPX für Karten- und Sport-Apps, CSV für Tabellen,
  JSON für eigene Auswertungen.
- **Optionale Cloud:** Supabase-Login und Sync in das eigene Projekt,
  abgesichert durch Row Level Security (RLS).

## Features

| Bereich | Funktion |
| --- | --- |
| 📍 Standort | Einzelabfrage mit Breitengrad, Längengrad, Genauigkeit, Höhe, Geschwindigkeit, Kurs und Zeit |
| ▶️ Tracking | Live-Aufzeichnung mit Session-Dauer, Mindestabstand und Genauigkeitsfilter |
| 🧭 Verlauf | Lokale Punktliste, Gesamtstrecke, Einzelpunkte löschen, Verlauf leeren |
| 💾 Export | GPX, CSV und JSON direkt aus der App |
| 🗺️ Karte | Eingebettete Live-Karte mit Position, Genauigkeitskreis, Route, Folgen/Zentrieren, Ebenen und Vollbild; externer Kartenlink zusätzlich verfügbar |
| 📱 Installation | Als PWA auf Mobilgeräten und Desktop installierbar |
| 🔌 Offline | App-Shell offline verfügbar; Aufzeichnung bleibt lokal möglich |
| 🔐 Cloud-Sync | Optionaler Supabase-Login, Upload lokaler Punkte, Abruf der letzten 14 Tage |
| ♿ Barrierefreiheit | Tastaturfokus, Live-Statusmeldungen, reduzierte Bewegung, responsives Layout |
| 🌗 Design | Dunkles und helles Farbschema passend zur Systemeinstellung |

## Plattformen

| Plattform | Nutzung | Installation |
| --- | --- | --- |
| **Android** | PWA in Chrome/Edge oder nativer Capacitor-Build | „App installieren“ bzw. Browser-Menü |
| **iOS / iPadOS** | PWA in Safari oder nativer Capacitor-Build | Teilen → „Zum Home-Bildschirm“ |
| **Windows** | PWA in Edge/Chrome | Installationssymbol in der Adressleiste |
| **macOS** | PWA in Safari/Chrome/Edge | „Zum Dock hinzufügen“ bzw. Installationssymbol |
| **Linux** | PWA in Chrome/Chromium oder Web-App | Installationssymbol in der Adressleiste |
| **Web** | Jeder moderne Browser mit Geolocation-API | Keine Installation nötig |

> **Wichtig zum Hintergrund-Tracking:** Browser- und PWA-Apps zeichnen
> zuverlässig im Vordergrund auf. Betriebssysteme schränken dauerhafte
> Standortabfragen im Hintergrund ein. Für echtes Hintergrund-Tracking ist
> der native Capacitor-Build mit einem nativen Geolocation-Plugin und den
> jeweiligen Plattformberechtigungen der vorgesehene nächste Schritt.

## Schnellstart

### Lokal testen

Voraussetzungen: ein moderner Browser und optional Node.js 20+ bzw. Python 3.

```bash
git clone https://github.com/bjoerncryopg/GPS_Logger.git
cd GPS_Logger
npm start
```

Danach im Browser öffnen:

```text
http://localhost:4173
```

Alternativ ohne npm:

```bash
python3 -m http.server 4173
```

> Die Geolocation-API funktioniert aus Sicherheitsgründen nur über
> **HTTPS** oder auf **localhost**.

### Tests ausführen

```bash
npm run check
npm test
```

Die Tests prüfen unter anderem Entfernungsberechnung, Session-Strecken,
Formatierung sowie GPX- und CSV-Export.

### Mit GitHub Pages veröffentlichen

1. Im Repository **Settings → Pages** öffnen.
2. Als Quelle **Deploy from a branch** wählen.
3. Branch **`main`** und Ordner **`/ (root)`** auswählen.
4. Speichern und die angezeigte HTTPS-Adresse öffnen.

Danach kann die App auf unterstützten Geräten direkt aus dem Browser
installiert werden.

## Installation als App

### Android

1. Die HTTPS-Adresse der App in Chrome öffnen.
2. Auf **„App installieren“** tippen oder im Browser-Menü
   **„App installieren“ / „Zum Startbildschirm hinzufügen“** wählen.
3. Standortberechtigung erst erlauben, wenn die App danach fragt.

### iPhone und iPad

1. Die HTTPS-Adresse in Safari öffnen.
2. **Teilen** antippen.
3. **„Zum Home-Bildschirm“** wählen.
4. GPS Logger vom Home-Bildschirm starten und den Standort erlauben.

### Windows, macOS und Linux

Die App in einem unterstützten Browser öffnen und das Installationssymbol
in der Adressleiste bzw. den entsprechenden Menüeintrag verwenden.

## Native Android- und iOS-Builds mit Capacitor

Die Datei [`capacitor.config.json`](capacitor.config.json) bereitet die
native Verpackung derselben Web-App vor. Die nativen Projekte werden lokal
erzeugt:

```bash
npm install @capacitor/core @capacitor/cli
npm install @capacitor/android @capacitor/ios
npx cap add android
npx cap add ios
npx cap sync
```

Anschließend:

```bash
npm run cap:android   # Android Studio öffnen
npm run cap:ios       # Xcode öffnen (nur macOS)
```

Vor einer Store-Veröffentlichung müssen unter anderem App-Icons in allen
geforderten Größen, Standort-Berechtigungstexte, Datenschutzangaben und –
falls gewünscht – natives Hintergrund-Tracking ergänzt und auf echten
Geräten getestet werden.

## Optionale Supabase-Synchronisierung

Die App funktioniert vollständig ohne Cloud. Wer die Punkte zusätzlich in
einem eigenen Supabase-Projekt speichern möchte:

1. In Supabase ein Projekt anlegen.
2. Den Inhalt von [`Schema.sql`](Schema.sql) im **SQL Editor** ausführen.
   Dadurch entstehen unter anderem `profiles` und `gps_positions`, Trigger
   sowie RLS-Policies.
3. In der App den Bereich **„Supabase-Synchronisierung“** öffnen.
4. Projekt-URL und **Publishable-/Anon-Key** eintragen.
5. Registrieren oder anmelden und synchronisieren.

Die App lädt dann nicht synchronisierte lokale Punkte hoch und übernimmt
die eigenen Serverpunkte der letzten 14 Tage in den lokalen Verlauf.

### Sicherheitsregeln

- **Niemals** den `service_role`-Key in der App oder im Repository verwenden.
- Der Publishable-/Anon-Key ist ein Client-Key; der eigentliche Schutz
  entsteht durch Authentifizierung und RLS.
- Das Passwort wird von der App nicht gespeichert.
- `user_id` wird nicht vom Client vorgegeben, sondern serverseitig über
  `auth.uid()` gesetzt.
- Jeder Benutzer darf laut RLS nur die eigenen GPS-Datensätze lesen,
  einfügen und löschen.

> Die ältere Datei `gps_logger_last_14_days.sql` beschreibt eine separate
> Tabelle `gps_locations`. Die App verwendet `gps_positions` aus
> `Schema.sql`. Die alte Datei bleibt als Experiment bzw. Referenz erhalten.

## Datenmodell

Ein lokal gespeicherter Punkt enthält:

```json
{
  "id": "lokale-uuid",
  "latitude": 0.0,
  "longitude": 0.0,
  "accuracy": 5.0,
  "altitude": null,
  "speed": null,
  "heading": null,
  "capturedAt": "2026-12-16T12:00:00.000Z",
  "source": "Browser Geolocation API",
  "sessionId": "tracking-session-uuid",
  "synced": false
}
```

Alle Koordinaten verwenden das Bezugssystem **WGS84**.

## Architektur

```mermaid
flowchart LR
    GPS[GPS / Standortdienste] --> API[Geolocation API]
    API --> APP[GPS Logger PWA]
    APP --> LOCAL[(Lokaler Verlauf)]
    APP --> EXPORT[GPX · CSV · JSON]
    APP -. optional .-> AUTH[Supabase Auth]
    AUTH --> DB[(Supabase PostgreSQL + RLS)]
    APP -. Capacitor .-> NATIVE[Android / iOS]
```

| Datei | Zweck |
| --- | --- |
| [`index.html`](index.html) | Semantische App-Struktur und Inhalte |
| [`styles.css`](styles.css) | Responsives Designsystem, Dark/Light Mode |
| [`app.js`](app.js) | Standort, Tracking, Verlauf, Export, Installation, UI-Logik |
| [`geo.js`](geo.js) | Entfernungen, Formatierung, GPX-/CSV-Erzeugung |
| [`map.js`](map.js) | Eingebettete Karte, Route, Genauigkeitskreis und Kartensteuerung |
| [`supabase-sync.js`](supabase-sync.js) | Optionaler, dynamisch geladener Cloud-Sync |
| [`manifest.webmanifest`](manifest.webmanifest) | PWA-Installation und App-Metadaten |
| [`service-worker.js`](service-worker.js) | Offline-Cache der App-Oberfläche |
| [`capacitor.config.json`](capacitor.config.json) | Vorbereitung nativer Builds |
| [`Schema.sql`](Schema.sql) | Supabase-Tabellen, Trigger und RLS |
| [`docs/DESIGN.md`](docs/DESIGN.md) | Designprinzipien, Farben, Komponenten, Responsive-Regeln |
| [`test/geo.test.js`](test/geo.test.js) | Automatisierte Tests der Geo-Logik |

Die eingebettete Karte wird aus Datenschutzgründen erst nach einem
ausdrücklichen Klick auf „Karte laden“ aktiviert. Erst dann werden
Kartenkacheln vom gewählten Anbieter abgerufen; gespeicherte GPS-Punkte
werden nicht an den Kartenanbieter gesendet.

Die früheren Dateien `Login.html`, `DB Connection.js`, `Readme_02.md`,
`exampledata.xml` und `gps_logger_last_14_days.sql` bleiben als bisherige
Experimente und Referenzen im Repository erhalten. Die neue App integriert
Login und Sync direkt in die Hauptoberfläche.

## Datenschutz & Sicherheit

- Standortabfrage nur nach ausdrücklicher Aktion der Nutzerin oder des Nutzers.
- Keine Werbung, kein Analytics-Tracking, keine versteckte Übertragung.
- Lokale Daten können jederzeit exportiert oder gelöscht werden.
- Cloud-Sync nur mit eigenem Supabase-Projekt und eigenem Login.
- Externe Karten werden erst nach einem bewussten Klick geöffnet.
- Für den Produktivbetrieb HTTPS, starke Passwörter und geprüfte
  RLS-Policies verwenden.

## Design

Das visuelle Konzept verbindet ein ruhiges, dunkles „Instrumentenpanel“
mit einer klaren Mint-Akzentfarbe, großen tabellarischen Koordinaten und
gut erreichbaren Touch-Zielen. Details zu Farben, Typografie, Komponenten,
Breakpoints und Barrierefreiheit stehen in
[`docs/DESIGN.md`](docs/DESIGN.md).

## Roadmap

- [x] Browserbasierte Standortanzeige
- [x] Installierbare Multiplattform-PWA
- [x] Lokales Tracking mit Verlauf und Strecke
- [x] GPX-, CSV- und JSON-Export
- [x] Optionaler Supabase-Sync mit RLS
- [x] Design- und Architekturdokumentation
- [ ] GitHub Pages aktivieren und auf echten Geräten testen
- [x] Kartenansicht mit aufgezeichneter Route
- [ ] Native Android-/iOS-Projekte erzeugen
- [ ] Natives Hintergrund-Tracking mit klaren Berechtigungsdialogen
- [ ] Import von GPX-Dateien
- [ ] Statistiken pro Session, Tag und Zeitraum

## Bekannte Grenzen

- Die Genauigkeit hängt von Gerät, Umgebung und Standortdiensten ab.
- Höhe, Geschwindigkeit und Kurs werden nicht von jedem Gerät geliefert.
- PWA-Installation und Berechtigungsdialoge unterscheiden sich je nach
  Betriebssystem und Browser.
- Dauerhaftes Hintergrund-Tracking erfordert die native App-Variante.
- Vor einem öffentlichen Launch sollten Datenschutztext, Impressum,
  Store-Angaben und die Supabase-Konfiguration rechtlich und technisch
  geprüft werden.

---

<div align="center">

**GPS Logger – klein, offen und auf deiner Seite.**  
Standort aufzeichnen, ohne die Kontrolle abzugeben.

</div>
