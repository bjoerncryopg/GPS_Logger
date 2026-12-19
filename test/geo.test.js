import assert from "node:assert/strict";
import test from "node:test";

import {
  entriesToCsv,
  entriesToGpx,
  formatDistance,
  formatDuration,
  haversineMeters,
  isValidCoordinate,
  totalDistanceMeters,
} from "../geo.js";
import { groupEntriesBySession } from "../map.js";

const berlin = { latitude: 52.520008, longitude: 13.404954 };
const potsdam = { latitude: 52.400931, longitude: 13.059139 };

test("validiert Koordinatenbereiche", () => {
  assert.equal(isValidCoordinate(52.52, 13.4), true);
  assert.equal(isValidCoordinate(91, 13.4), false);
  assert.equal(isValidCoordinate(52.52, 181), false);
  assert.equal(isValidCoordinate(Number.NaN, 13.4), false);
});

test("berechnet die Entfernung Berlin–Potsdam plausibel", () => {
  const distance = haversineMeters(berlin, potsdam);
  assert.ok(distance > 25_000 && distance < 29_000, `Unerwartete Distanz: ${distance}`);
});

test("verbindet nur Punkte derselben Session", () => {
  const entries = [
    { ...berlin, capturedAt: "2026-12-16T10:00:00.000Z", sessionId: "a" },
    { ...potsdam, capturedAt: "2026-12-16T11:00:00.000Z", sessionId: "a" },
    { ...berlin, capturedAt: "2026-12-16T12:00:00.000Z", sessionId: "b" },
  ];
  const total = totalDistanceMeters(entries);
  assert.ok(total > 25_000 && total < 29_000);
});

test("formatiert Strecke und Dauer auf Deutsch", () => {
  assert.equal(formatDistance(850), "850 m");
  assert.equal(formatDistance(12_340), "12,34 km");
  assert.equal(formatDuration(65_000), "1:05");
  assert.equal(formatDuration(3_665_000), "1:01:05");
});

test("exportiert GPX und CSV", () => {
  const entries = [
    {
      ...berlin,
      accuracy: 5,
      altitude: 34,
      speed: 1.4,
      heading: 90,
      capturedAt: "2026-12-16T10:00:00.000Z",
      source: "Test",
      sessionId: "a",
      synced: false,
    },
  ];
  assert.match(entriesToGpx(entries), /<trkpt lat="52\.520008" lon="13\.404954">/);
  assert.match(entriesToCsv(entries), /captured_at,latitude,longitude/);
  assert.match(entriesToCsv(entries), /52\.520008,13\.404954/);
});

test("gruppiert Kartenpunkte nach Tracking-Session", () => {
  const groups = groupEntriesBySession([
    { ...berlin, capturedAt: "2026-12-16T10:00:00.000Z", sessionId: "a" },
    { ...potsdam, capturedAt: "2026-12-16T11:00:00.000Z", sessionId: "a" },
    { ...berlin, capturedAt: "2026-12-16T12:00:00.000Z", sessionId: null },
  ]);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].entries.length, 2);
  assert.equal(groups[1].sessionId, null);
});

import { isBackgroundAvailable, normalizeBackgroundLocation } from "../background.js";

test("normalisiert Hintergrund-Standorte des Community-Plugins", () => {
  const position = normalizeBackgroundLocation({
    latitude: 51.45, longitude: 7.95, accuracy: 8, altitude: 120,
    speed: 1.2, bearing: 90, time: 1797681454000,
  });
  assert.equal(position.coords.latitude, 51.45);
  assert.equal(position.coords.heading, 90);
  assert.equal(position.timestamp, 1797681454000);
  assert.equal(isBackgroundAvailable({}), false);
  assert.equal(isBackgroundAvailable({ Capacitor: { Plugins: { BackgroundGeolocation: { addWatcher() {} } } } }), true);
});

import { createPlace, placesToGpx, placesToJson } from "../places.js";

test("erstellt spezielle Orte mit Foto und exportiert sie", () => {
  const place = createPlace({
    name: "Aussicht", category: "Natur", note: "Test", latitude: 51.45,
    longitude: 7.95, accuracy: 6, photoDataUrl: "data:image/jpeg;base64,abc",
    capturedAt: "2026-12-19T12:00:00.000Z",
  });
  assert.equal(place.name, "Aussicht");
  assert.match(placesToGpx([place]), /<wpt lat="51.45" lon="7.95">/);
  assert.match(placesToJson([place]), /Aussicht/);
  assert.throws(() => createPlace({ name: "X", latitude: 1, longitude: 2 }), /Foto fehlt/);
});
