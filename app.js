import {
  entriesToCsv,
  entriesToGpx,
  formatDistance,
  formatDuration,
  haversineMeters,
  isValidCoordinate,
  totalDistanceMeters,
} from "./geo.js";
import { SupabaseSync } from "./supabase-sync.js";
import { GpsMap } from "./map.js";
import { isBackgroundAvailable, startBackgroundWatcher, stopBackgroundWatcher } from "./background.js";
import { compressPhoto, createPlace, placesToGpx, placesToJson } from "./places.js";

const STORAGE_KEYS = {
  entries: "gps-logger.entries.v1",
  settings: "gps-logger.settings.v1",
  cloud: "gps-logger.cloud-config.v1",
  places: "gps-logger.places.v1",
};

const DEFAULT_SETTINGS = {
  minDistanceMeters: 5,
  maxAccuracyMeters: 100,
  wakeLock: true,
  backgroundTracking: true,
};

const $ = (id) => document.getElementById(id);
const els = {
  latitude: $("latitude"),
  longitude: $("longitude"),
  accuracy: $("accuracy-chip"),
  altitude: $("altitude"),
  speed: $("speed"),
  heading: $("heading"),
  timestamp: $("timestamp"),
  status: $("status-text"),
  dot: $("status-dot"),
  message: $("message"),
  locate: $("locate-button"),
  tracking: $("tracking-button"),
  save: $("save-button"),
  copy: $("copy-button"),
  map: $("map-link"),
  install: $("install-button"),
  network: $("network-status"),
  sessionBadge: $("session-badge"),
  sessionTime: $("session-time"),
  entryCount: $("entry-count"),
  totalDistance: $("total-distance"),
  unsyncedCount: $("unsynced-count"),
  lastEntry: $("last-entry"),
  history: $("history-list"),
  historyEmpty: $("history-empty"),
  exportGpx: $("export-gpx"),
  exportCsv: $("export-csv"),
  exportJson: $("export-json"),
  clear: $("clear-button"),
  minDistance: $("setting-min-distance"),
  maxAccuracy: $("setting-max-accuracy"),
  wakeLock: $("setting-wake-lock"),
  backgroundTracking: $("setting-background-tracking"),
  cloudUrl: $("supabase-url"),
  cloudKey: $("supabase-key"),
  cloudEmail: $("supabase-email"),
  cloudPassword: $("supabase-password"),
  cloudUsername: $("supabase-username"),
  cloudLogin: $("cloud-login"),
  cloudRegister: $("cloud-register"),
  cloudSync: $("cloud-sync"),
  cloudLogout: $("cloud-logout"),
  cloudStatus: $("cloud-status"),
  map: $("map"),
  mapShell: $("map-shell"),
  mapStatus: $("map-status"),
  loadMap: $("load-map-button"),
  mapFollow: $("map-follow-button"),
  mapRecenter: $("map-recenter-button"),
  mapFit: $("map-fit-button"),
  mapFullscreen: $("map-fullscreen-button"),
  placeCount: $("place-count"), placeForm: $("place-form"), placeName: $("place-name"),
  placeCategory: $("place-category"), placeNote: $("place-note"), placePhoto: $("place-photo"),
  placePreview: $("place-photo-preview"), placeLocate: $("place-locate"), placeStatus: $("place-status"),
  placeSearch: $("place-search"), placesList: $("places-list"), placesEmpty: $("places-empty"),
  placesExportJson: $("places-export-json"), placesExportGpx: $("places-export-gpx"),
};

let entries = loadJson(STORAGE_KEYS.entries, []);
let places = loadJson(STORAGE_KEYS.places, []);
let placePoint = null;
let placePhotoDataUrl = null;
let settings = { ...DEFAULT_SETTINGS, ...loadJson(STORAGE_KEYS.settings, {}) };
let latest = null;
let watchId = null;
let backgroundWatcherId = null;
let tracking = false;
let sessionId = null;
let sessionStartedAt = null;
let sessionTimer = null;
let wakeLockSentinel = null;
let deferredInstallPrompt = null;
const supabaseSync = new SupabaseSync();
const gpsMap = new GpsMap(els.map, els.mapStatus, {
  onFollowChange(follow) {
    els.mapFollow.classList.toggle("is-active", follow);
    els.mapFollow.setAttribute("aria-pressed", String(follow));
    els.mapFollow.textContent = follow ? "◎ Folgen aktiv" : "◎ Folgen";
  },
});

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function persistEntries() {
  saveJson(STORAGE_KEYS.entries, entries);
}

function persistSettings() {
  saveJson(STORAGE_KEYS.settings, settings);
}

function setMessage(text, type = "") {
  els.message.textContent = text;
  els.message.className = `message${type ? ` ${type}` : ""}`;
}

function setCloudStatus(text, type = "") {
  els.cloudStatus.textContent = text;
  els.cloudStatus.className = `message${type ? ` ${type}` : ""}`;
}

function setStatus(text, state = "") {
  els.status.textContent = text;
  els.dot.className = `dot${state ? ` ${state}` : ""}`;
}

function formatNumber(value, digits = 6) {
  return Number.isFinite(value) ? value.toFixed(digits) : "–";
}

function normalizePosition(position) {
  const coords = position.coords;
  return {
    latitude: coords.latitude,
    longitude: coords.longitude,
    accuracy: Number.isFinite(coords.accuracy) ? coords.accuracy : null,
    altitude: Number.isFinite(coords.altitude) ? coords.altitude : null,
    speed: Number.isFinite(coords.speed) ? coords.speed : null,
    heading: Number.isFinite(coords.heading) ? coords.heading : null,
    capturedAt: new Date(position.timestamp || Date.now()).toISOString(),
    source: "Browser Geolocation API",
  };
}

function renderLatest() {
  if (!latest) return;
  els.latitude.textContent = formatNumber(latest.latitude);
  els.longitude.textContent = formatNumber(latest.longitude);
  els.accuracy.textContent = latest.accuracy === null
    ? "Genauigkeit: –"
    : `Genauigkeit: ±${Math.round(latest.accuracy)} m`;
  els.altitude.textContent = latest.altitude === null ? "Nicht verfügbar" : `${formatNumber(latest.altitude, 1)} m`;
  els.speed.textContent = latest.speed === null ? "Nicht verfügbar" : `${formatNumber(latest.speed * 3.6, 1)} km/h`;
  els.heading.textContent = latest.heading === null ? "Nicht verfügbar" : `${formatNumber(latest.heading, 0)}°`;
  els.timestamp.textContent = new Date(latest.capturedAt).toLocaleString("de-DE");
  els.save.disabled = false;
  els.copy.disabled = false;
  els.map.href = `https://www.openstreetmap.org/?mlat=${encodeURIComponent(latest.latitude)}&mlon=${encodeURIComponent(latest.longitude)}#map=17/${encodeURIComponent(latest.latitude)}/${encodeURIComponent(latest.longitude)}`;
  els.map.classList.remove("is-disabled");
  els.map.removeAttribute("aria-disabled");
  gpsMap.updatePosition(latest);
}


function persistPlaces() { saveJson(STORAGE_KEYS.places, places); }
function escapeHtml(value) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
function renderPlaces() {
  const query = els.placeSearch.value.trim().toLowerCase();
  const visible = places.filter((place) => !query || `${place.name} ${place.category} ${place.note}`.toLowerCase().includes(query));
  els.placeCount.textContent = `${places.length} ${places.length === 1 ? "Ort" : "Orte"}`;
  els.placesEmpty.hidden = visible.length > 0;
  els.placesExportJson.disabled = places.length === 0;
  els.placesExportGpx.disabled = places.length === 0;
  els.placesList.innerHTML = visible.map((place) => `
    <li class="place-card">
      <img src="${place.photoDataUrl}" alt="Foto von ${escapeHtml(place.name)}" loading="lazy">
      <div>
        <strong>${escapeHtml(place.name)}</strong>
        <span>${escapeHtml(place.category)} · ${new Date(place.capturedAt).toLocaleString("de-DE")}</span>
        <code>${place.latitude.toFixed(6)}, ${place.longitude.toFixed(6)}</code>
        ${place.note ? `<p>${escapeHtml(place.note)}</p>` : ""}
        <div class="actions actions-compact">
          <a class="button button-ghost" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${place.latitude}&mlon=${place.longitude}#map=17/${place.latitude}/${place.longitude}">Karte öffnen</a>
          <button class="button button-danger" type="button" data-delete-place="${place.id}">Löschen</button>
        </div>
      </div>
    </li>`).join("");
  els.placesList.querySelectorAll("[data-delete-place]").forEach((button) => {
    button.addEventListener("click", () => {
      const place = places.find((item) => item.id === button.dataset.deletePlace);
      if (!place || !window.confirm(`Ort „${place.name}“ mit Foto wirklich löschen?`)) return;
      places = places.filter((item) => item.id !== place.id);
      persistPlaces(); renderPlaces();
    });
  });
}
function capturePlacePoint() {
  if (!requireGeolocation()) return;
  els.placeStatus.textContent = "Aktuelle Koordinaten werden ermittelt …";
  navigator.geolocation.getCurrentPosition((position) => {
    handlePosition(position);
    placePoint = { ...latest };
    els.placeStatus.textContent = `Koordinaten bereit: ${placePoint.latitude.toFixed(6)}, ${placePoint.longitude.toFixed(6)} (±${Math.round(placePoint.accuracy || 0)} m)`;
  }, handleGeolocationError, geolocationOptions());
}

function renderHistory() {
  gpsMap.setEntries(entries);
  const sorted = [...entries].sort((a, b) => new Date(b.capturedAt) - new Date(a.capturedAt));
  els.entryCount.textContent = `${entries.length} ${entries.length === 1 ? "Punkt" : "Punkte"}`;
  els.totalDistance.textContent = formatDistance(totalDistanceMeters(entries));
  els.unsyncedCount.textContent = String(entries.filter((entry) => !entry.synced).length);
  els.lastEntry.textContent = sorted[0]
    ? new Date(sorted[0].capturedAt).toLocaleString("de-DE")
    : "–";

  const hasEntries = entries.length > 0;
  els.exportGpx.disabled = !hasEntries;
  els.exportCsv.disabled = !hasEntries;
  els.exportJson.disabled = !hasEntries;
  els.clear.disabled = !hasEntries;
  els.historyEmpty.hidden = hasEntries;

  els.history.replaceChildren(
    ...sorted.slice(0, 100).map((entry) => {
      const item = document.createElement("li");
      item.className = "history-item";

      const text = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = `${formatNumber(entry.latitude)}, ${formatNumber(entry.longitude)}`;
      const meta = document.createElement("span");
      const accuracy = entry.accuracy === null || entry.accuracy === undefined
        ? "Genauigkeit unbekannt"
        : `±${Math.round(entry.accuracy)} m`;
      meta.textContent = `${new Date(entry.capturedAt).toLocaleString("de-DE")} · ${accuracy} · ${entry.synced ? "synchronisiert" : "lokal"}`;
      text.append(title, meta);

      const remove = document.createElement("button");
      remove.className = "icon-button";
      remove.type = "button";
      remove.textContent = "×";
      remove.title = "Punkt löschen";
      remove.setAttribute("aria-label", `GPS-Punkt vom ${new Date(entry.capturedAt).toLocaleString("de-DE")} löschen`);
      remove.addEventListener("click", () => {
        entries = entries.filter((candidate) => candidate.id !== entry.id);
        persistEntries();
        renderHistory();
        setMessage("GPS-Punkt wurde lokal gelöscht.", "success");
      });

      item.append(text, remove);
      return item;
    }),
  );
}

function addEntry(point, { force = false } = {}) {
  if (!point || !isValidCoordinate(point.latitude, point.longitude)) {
    setMessage("Ungültige GPS-Koordinaten – Punkt wurde nicht gespeichert.", "error");
    return false;
  }
  if (!force && point.accuracy !== null && point.accuracy > settings.maxAccuracyMeters) {
    setMessage(
      `Position angezeigt, aber nicht gespeichert: ±${Math.round(point.accuracy)} m ist ungenauer als dein Limit von ${settings.maxAccuracyMeters} m.`,
    );
    return false;
  }

  const lastInSession = [...entries]
    .filter((entry) => entry.sessionId && entry.sessionId === sessionId)
    .sort((a, b) => new Date(b.capturedAt) - new Date(a.capturedAt))[0];

  if (!force && tracking && lastInSession) {
    const distance = haversineMeters(lastInSession, point);
    if (distance < settings.minDistanceMeters) return false;
  }

  const entry = {
    id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    ...point,
    sessionId: tracking ? sessionId : null,
    synced: false,
  };
  entries.push(entry);
  persistEntries();
  renderHistory();
  return true;
}

function handlePosition(position, { record = false } = {}) {
  latest = normalizePosition(position);
  renderLatest();
  setStatus(tracking ? "Live-Tracking aktiv" : "Standort ermittelt", "live");
  if (record) {
    const saved = addEntry(latest);
    if (saved) setMessage("Tracking läuft. Neuer GPS-Punkt wurde lokal gespeichert.", "success");
  }
}

function handleGeolocationError(error) {
  const messages = {
    1: "Standortzugriff verweigert. Erlaube den Zugriff in den Website-, App- bzw. Browser-Einstellungen.",
    2: "Dein Standort ist derzeit nicht verfügbar. Prüfe GPS und Standortdienste und versuche es erneut.",
    3: "Die Standortabfrage hat zu lange gedauert. Versuche es erneut – am besten mit freier Sicht zum Himmel.",
  };
  setStatus("Standort nicht verfügbar", "error");
  setMessage(messages[error.code] || "Unbekannter Fehler beim Abrufen des Standorts.", "error");
  if (tracking) stopTracking({ keepMessage: true });
}

function geolocationOptions() {
  return { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 };
}

function requireGeolocation() {
  if (!("geolocation" in navigator)) {
    setStatus("Geolocation nicht unterstützt", "error");
    setMessage("Dieses Gerät bzw. dieser Browser unterstützt keine Geolocation-API.", "error");
    return false;
  }
  if (!window.isSecureContext) {
    setStatus("HTTPS erforderlich", "error");
    setMessage("Standortzugriff erfordert HTTPS oder localhost. Öffne die App über eine sichere Verbindung.", "error");
    return false;
  }
  return true;
}

function locateOnce() {
  if (!requireGeolocation()) return;
  els.locate.disabled = true;
  setStatus("Standort wird gesucht …");
  setMessage("Warte auf GPS-/Standortdaten …");
  navigator.geolocation.getCurrentPosition(
    (position) => {
      handlePosition(position);
      setMessage("Position erfolgreich ermittelt. Mit „Punkt speichern“ übernimmst du sie in den Verlauf.", "success");
      els.locate.disabled = false;
    },
    (error) => {
      handleGeolocationError(error);
      els.locate.disabled = false;
    },
    geolocationOptions(),
  );
}

async function requestWakeLock() {
  if (!settings.wakeLock || !("wakeLock" in navigator) || wakeLockSentinel) return;
  try {
    wakeLockSentinel = await navigator.wakeLock.request("screen");
    wakeLockSentinel.addEventListener("release", () => {
      wakeLockSentinel = null;
    });
  } catch {
    // Wake Lock ist optional; Tracking funktioniert auch ohne.
  }
}

async function releaseWakeLock() {
  try {
    await wakeLockSentinel?.release();
  } catch {
    // Ignorieren: Der Sentinel kann bereits freigegeben sein.
  }
  wakeLockSentinel = null;
}

function updateSessionTime() {
  if (!sessionStartedAt) return;
  els.sessionTime.textContent = formatDuration(Date.now() - sessionStartedAt);
}

async function startTracking() {
  if (tracking) return;
  const useBackground = settings.backgroundTracking && isBackgroundAvailable();
  if (!useBackground && !requireGeolocation()) return;
  tracking = true;
  sessionId = globalThis.crypto?.randomUUID?.() || `session-${Date.now()}`;
  sessionStartedAt = Date.now();
  els.tracking.textContent = "■ Tracking stoppen";
  els.sessionBadge.hidden = false;
  updateSessionTime();
  sessionTimer = window.setInterval(updateSessionTime, 1000);
  setStatus("Live-Tracking wird gestartet …");
  setMessage("Tracking aktiv. Punkte werden lokal gespeichert, sobald sie deinen Abstands- und Genauigkeitsregeln entsprechen.");
  void requestWakeLock();

  if (useBackground) {
    try {
      backgroundWatcherId = await startBackgroundWatcher({
        distanceFilter: settings.minDistanceMeters,
        onLocation: (position) => handlePosition(position, { record: true }),
        onError: (error) => {
          setStatus("Hintergrund-Tracking Fehler", "error");
          setMessage(`Hintergrund-Standort nicht verfügbar: ${error?.message || error}. Berechtigung in den Android-Einstellungen prüfen.`, "error");
        },
      });
      setStatus("Hintergrund-Tracking aktiv", "live");
      setMessage("Hintergrund-Prototyp aktiv: Aufzeichnung läuft über den Android Foreground Service weiter, auch bei gewechselter App oder ausgeschaltetem Bildschirm.", "success");
      return;
    } catch (error) {
      setMessage(`Hintergrund-Plugin nicht startbar (${error?.message || error}); Vordergrund-Tracking wird verwendet.`, "error");
    }
  }
  watchId = navigator.geolocation.watchPosition(
    (position) => handlePosition(position, { record: true }),
    handleGeolocationError,
    geolocationOptions(),
  );
}

function stopTracking({ keepMessage = false } = {}) {
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  watchId = null;
  if (backgroundWatcherId) void stopBackgroundWatcher(backgroundWatcherId);
  backgroundWatcherId = null;
  tracking = false;
  sessionId = null;
  sessionStartedAt = null;
  window.clearInterval(sessionTimer);
  sessionTimer = null;
  els.tracking.textContent = "▶ Tracking starten";
  els.sessionBadge.hidden = true;
  void releaseWakeLock();
  setStatus(latest ? "Letzte Position verfügbar" : "Tracking gestoppt", latest ? "live" : "");
  if (!keepMessage) {
    setMessage("Tracking wurde gestoppt. Es werden keine weiteren Standortdaten abgefragt.", "success");
  }
}

async function copyCoordinates() {
  if (!latest) return;
  const text = `${latest.latitude}, ${latest.longitude}`;
  try {
    await navigator.clipboard.writeText(text);
    setMessage(`Koordinaten kopiert: ${text}`, "success");
  } catch {
    setMessage(`Kopieren nicht möglich. Koordinaten manuell markieren: ${text}`, "error");
  }
}

function download(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportEntries(format) {
  if (entries.length === 0) return;
  const stamp = new Date().toISOString().slice(0, 19).replaceAll(":", "-");
  if (format === "gpx") {
    download(`gps-logger-${stamp}.gpx`, entriesToGpx(entries), "application/gpx+xml;charset=utf-8");
  } else if (format === "csv") {
    download(`gps-logger-${stamp}.csv`, entriesToCsv(entries), "text/csv;charset=utf-8");
  } else {
    download(
      `gps-logger-${stamp}.json`,
      `${JSON.stringify(entries, null, 2)}\n`,
      "application/json;charset=utf-8",
    );
  }
  setMessage(`${format.toUpperCase()}-Export wurde erstellt.`, "success");
}

function readCloudConfig() {
  const config = {
    url: els.cloudUrl.value.trim(),
    anonKey: els.cloudKey.value.trim(),
    email: els.cloudEmail.value.trim(),
  };
  // Passwort wird bewusst niemals gespeichert.
  saveJson(STORAGE_KEYS.cloud, config);
  return config;
}

function restoreCloudConfig() {
  const config = loadJson(STORAGE_KEYS.cloud, {});
  els.cloudUrl.value = config.url || "";
  els.cloudKey.value = config.anonKey || "";
  els.cloudEmail.value = config.email || "";
}

function mergeRemoteEntries(remoteEntries) {
  const keyOf = (entry) => `${entry.capturedAt}|${entry.latitude}|${entry.longitude}`;
  const known = new Set(entries.map(keyOf));
  let added = 0;
  for (const remote of remoteEntries) {
    if (!known.has(keyOf(remote))) {
      entries.push(remote);
      known.add(keyOf(remote));
      added += 1;
    }
  }
  entries.sort((a, b) => new Date(a.capturedAt) - new Date(b.capturedAt));
  return added;
}

async function runCloudSync() {
  const config = readCloudConfig();
  els.cloudSync.disabled = true;
  setCloudStatus("Synchronisierung läuft …");
  try {
    const result = await supabaseSync.sync(config, entries);
    const uploadedIds = new Set(result.uploadedIds);
    entries = entries.map((entry) =>
      uploadedIds.has(entry.id) ? { ...entry, synced: true } : entry,
    );
    const added = mergeRemoteEntries(result.remoteEntries);
    persistEntries();
    renderHistory();
    setCloudStatus(
      result.warning ||
        `Synchronisierung fertig: ${result.uploaded} Punkt(e) hochgeladen, ${added} neue Punkt(e) aus den letzten 14 Tagen übernommen. Angemeldet als ${result.user.email || result.user.id}.`,
      result.warning ? "error" : "success",
    );
  } catch (error) {
    setCloudStatus(`Synchronisierung fehlgeschlagen: ${error.message || error}`, "error");
  } finally {
    els.cloudSync.disabled = false;
  }
}

async function cloudLogin() {
  const config = readCloudConfig();
  const password = els.cloudPassword.value;
  if (!config.email || !password) {
    setCloudStatus("Bitte E-Mail und Passwort eintragen.", "error");
    return;
  }
  els.cloudLogin.disabled = true;
  setCloudStatus("Anmeldung läuft …");
  try {
    const user = await supabaseSync.login(config, config.email, password);
    els.cloudPassword.value = "";
    setCloudStatus(`Angemeldet als ${user.email || user.id}. Synchronisierung startet …`, "success");
    await runCloudSync();
  } catch (error) {
    setCloudStatus(`Anmeldung fehlgeschlagen: ${error.message || error}`, "error");
  } finally {
    els.cloudLogin.disabled = false;
  }
}

async function cloudRegister() {
  const config = readCloudConfig();
  const password = els.cloudPassword.value;
  const username = els.cloudUsername.value.trim();
  if (!config.email || !password || !username) {
    setCloudStatus("Für die Registrierung bitte E-Mail, Passwort und Benutzername eintragen.", "error");
    return;
  }
  els.cloudRegister.disabled = true;
  setCloudStatus("Registrierung läuft …");
  try {
    const data = await supabaseSync.register(config, config.email, password, username);
    els.cloudPassword.value = "";
    setCloudStatus(
      data.session
        ? "Registrierung erfolgreich und Sitzung aktiv. Du kannst jetzt synchronisieren."
        : "Registrierung angelegt. Bitte bestätige ggf. deine E-Mail und melde dich danach an.",
      "success",
    );
  } catch (error) {
    setCloudStatus(`Registrierung fehlgeschlagen: ${error.message || error}`, "error");
  } finally {
    els.cloudRegister.disabled = false;
  }
}

async function cloudLogout() {
  const config = readCloudConfig();
  try {
    await supabaseSync.logout(config);
    els.cloudPassword.value = "";
    setCloudStatus("Abgemeldet. Lokale Punkte bleiben auf diesem Gerät erhalten.", "success");
  } catch (error) {
    setCloudStatus(`Abmeldung fehlgeschlagen: ${error.message || error}`, "error");
  }
}

function applySettingsToForm() {
  els.minDistance.value = settings.minDistanceMeters;
  els.maxAccuracy.value = settings.maxAccuracyMeters;
  els.wakeLock.checked = settings.wakeLock;
  els.backgroundTracking.checked = settings.backgroundTracking;
}

function readSettingsFromForm() {
  settings = {
    minDistanceMeters: Math.max(0, Math.min(10_000, Number(els.minDistance.value) || 0)),
    maxAccuracyMeters: Math.max(1, Math.min(10_000, Number(els.maxAccuracy.value) || DEFAULT_SETTINGS.maxAccuracyMeters)),
    wakeLock: els.wakeLock.checked,
    backgroundTracking: els.backgroundTracking.checked,
  };
  persistSettings();
  if (tracking && settings.wakeLock) void requestWakeLock();
  if (!settings.wakeLock) void releaseWakeLock();
}

function updateNetworkStatus() {
  els.network.textContent = navigator.onLine ? "Online" : "Offline · lokal aktiv";
}

els.loadMap.addEventListener("click", async () => {
  els.loadMap.disabled = true;
  els.loadMap.textContent = "Karte lädt …";
  try {
    await gpsMap.load();
    gpsMap.setEntries(entries);
    if (latest) gpsMap.updatePosition(latest, { center: true });
    for (const button of [els.mapFollow, els.mapRecenter, els.mapFit, els.mapFullscreen]) {
      button.disabled = false;
    }
    els.loadMap.textContent = "Karte geladen";
    setMessage("Karte geladen. Position, Genauigkeit und Route werden jetzt visualisiert.", "success");
  } catch (error) {
    els.loadMap.disabled = false;
    els.loadMap.textContent = "Karte erneut laden";
    els.mapStatus.textContent = `Karte konnte nicht geladen werden: ${error.message || error} Prüfe deine Internetverbindung.`;
    setMessage("Die Karte konnte nicht geladen werden. Tracking und Verlauf funktionieren weiterhin lokal.", "error");
  }
});
els.mapFollow.addEventListener("click", () => {
  gpsMap.setFollow(!gpsMap.follow, { center: !gpsMap.follow });
});
els.mapRecenter.addEventListener("click", () => {
  gpsMap.setFollow(true, { center: true });
  if (!latest) setMessage("Noch keine Position vorhanden. Ermittle zuerst deinen Standort.");
});
els.mapFit.addEventListener("click", () => {
  gpsMap.setFollow(false);
  if (!gpsMap.fitTrack()) setMessage("Noch keine Route vorhanden. Starte das Tracking oder speichere einen Punkt.");
});
els.mapFullscreen.addEventListener("click", async () => {
  const ok = await gpsMap.toggleFullscreen(els.mapShell).catch(() => false);
  if (!ok) setMessage("Vollbild wird auf diesem Gerät oder in diesem Browser nicht unterstützt.", "error");
});
els.locate.addEventListener("click", locateOnce);
els.tracking.addEventListener("click", () => (tracking ? stopTracking() : startTracking()));
els.save.addEventListener("click", () => {
  if (latest && addEntry(latest, { force: true })) {
    setMessage("GPS-Punkt wurde lokal gespeichert.", "success");
  }
});
els.copy.addEventListener("click", copyCoordinates);
els.exportGpx.addEventListener("click", () => exportEntries("gpx"));
els.exportCsv.addEventListener("click", () => exportEntries("csv"));
els.exportJson.addEventListener("click", () => exportEntries("json"));
els.clear.addEventListener("click", () => {
  if (!window.confirm("Gesamten lokalen GPS-Verlauf wirklich löschen? Bereits synchronisierte Cloud-Daten bleiben bestehen.")) return;
  entries = [];
  persistEntries();
  renderHistory();
  setMessage("Lokaler Verlauf wurde gelöscht.", "success");
});
els.minDistance.addEventListener("change", readSettingsFromForm);
els.maxAccuracy.addEventListener("change", readSettingsFromForm);
els.wakeLock.addEventListener("change", readSettingsFromForm);
els.backgroundTracking.addEventListener("change", readSettingsFromForm);

els.placeLocate.addEventListener("click", capturePlacePoint);
els.placeSearch.addEventListener("input", renderPlaces);
els.placePhoto.addEventListener("change", async () => {
  const file = els.placePhoto.files?.[0];
  if (!file) return;
  try {
    placePhotoDataUrl = await compressPhoto(file);
    els.placePreview.src = placePhotoDataUrl;
    els.placePreview.hidden = false;
    if (!placePoint) capturePlacePoint();
  } catch (error) {
    placePhotoDataUrl = null;
    els.placeStatus.textContent = `Foto konnte nicht verarbeitet werden: ${error.message || error}`;
  }
});
els.placeForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const point = placePoint || latest;
  if (!point) { els.placeStatus.textContent = "Bitte zuerst aktuelle Koordinaten holen."; capturePlacePoint(); return; }
  try {
    const place = createPlace({
      name: els.placeName.value, category: els.placeCategory.value, note: els.placeNote.value,
      latitude: point.latitude, longitude: point.longitude, accuracy: point.accuracy,
      photoDataUrl: placePhotoDataUrl, capturedAt: new Date().toISOString(),
    });
    places = [place, ...places];
    persistPlaces(); renderPlaces();
    els.placeForm.reset(); els.placePreview.hidden = true; placePhotoDataUrl = null; placePoint = null;
    els.placeStatus.textContent = `Ort „${place.name}“ mit Foto und Koordinaten gespeichert.`;
    setMessage(`Spezialort „${place.name}“ gespeichert.`, "success");
  } catch (error) {
    els.placeStatus.textContent = `Ort konnte nicht gespeichert werden: ${error.message || error}`;
  }
});
els.placesExportJson.addEventListener("click", () => download("gps-places.json", placesToJson(places), "application/json"));
els.placesExportGpx.addEventListener("click", () => download("gps-places.gpx", placesToGpx(places), "application/gpx+xml"));
els.cloudLogin.addEventListener("click", cloudLogin);
els.cloudRegister.addEventListener("click", cloudRegister);
els.cloudSync.addEventListener("click", runCloudSync);
els.cloudLogout.addEventListener("click", cloudLogout);
for (const input of [els.cloudUrl, els.cloudKey, els.cloudEmail]) {
  input.addEventListener("change", readCloudConfig);
}

window.addEventListener("online", updateNetworkStatus);
window.addEventListener("offline", updateNetworkStatus);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && tracking) void requestWakeLock();
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  els.install.hidden = false;
});
els.install.addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;
  await deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  els.install.hidden = true;
});
window.addEventListener("appinstalled", () => {
  els.install.hidden = true;
  setMessage("GPS Logger wurde als App installiert.", "success");
});

if ("serviceWorker" in navigator && window.isSecureContext) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("service-worker.js").catch(() => {
      // Die App funktioniert auch ohne Offline-Cache.
    });
  });
}

applySettingsToForm();
restoreCloudConfig();
updateNetworkStatus();
renderHistory();
renderPlaces();
if (!("geolocation" in navigator)) {
  els.locate.disabled = true;
  els.tracking.disabled = true;
  setStatus("Geolocation nicht unterstützt", "error");
  setMessage("Dieser Browser unterstützt keine Standortabfrage. Bitte verwende einen aktuellen Browser oder die native App.", "error");
}
