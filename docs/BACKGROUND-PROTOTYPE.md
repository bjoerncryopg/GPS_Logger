# Hintergrund-Prototyp (moto g05)

Status: AUTHORED. Echter Gerätetest NOT_RUN.

## Technik
- Plugin: `@capacitor-community/background-geolocation` v1
- Capacitor 6, `android.useLegacyBridge: true` in `capacitor.config.json`
  (ohne Legacy Bridge stoppt Android das Tracking nach ca. 5 Minuten)
- Adapter: `background.js`; Browser/PWA fällt ehrlich auf
  Vordergrund-`watchPosition` zurück
- Sichtbar gestartete Session mit Foreground-Service-Benachrichtigung;
  kein `ACCESS_BACKGROUND_LOCATION` für diesen Prototyp

## Build auf einem Rechner mit Android Studio / SDK
```bash
npm install
npx cap add android   # nur beim ersten Mal
npx cap sync android
npx cap open android
```
In Android Studio auf dem moto g05 installieren (USB-Debugging) oder:
```bash
npm run android:debug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

Prüfen, dass `android/app/src/main/AndroidManifest.xml` Standort- und
Foreground-Service-Berechtigungen des Plugins enthält; Standort in den
Android-Einstellungen auf „Während der Nutzung“ erlauben und
Benachrichtigungen zulassen.

## 30-Minuten-Gerätetest
1. App öffnen, „Hintergrund-Prototyp“ aktiv lassen, Tracking starten.
2. Benachrichtigung „GPS Logger zeichnet auf“ muss sichtbar sein.
3. Bildschirm aus, 10 Minuten gehen/fahren, App wechseln.
4. Nach 30 Minuten App öffnen und Tracking stoppen.
5. Prüfen: Punkte ohne 5-Minuten-Lücke, Route plausibel, GPX-Export,
   Akkuverbrauch notieren.

Ergebnis als VERIFIED nur mit diesem Lauf; sonst NOT_RUN/BLOCKED mit
genauem Fehler (Berechtigung, Benachrichtigung, Lücke, Akku).
