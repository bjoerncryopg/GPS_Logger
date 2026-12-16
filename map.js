/**
 * Eingebettete Karte für den GPS Logger.
 *
 * Leaflet und Kartenkacheln werden erst nach ausdrücklicher Nutzeraktion
 * geladen. So bleibt die App lokal-first und sendet vor dem Laden der Karte
 * keine Anfragen an Kartenanbieter.
 */

export function groupEntriesBySession(entries) {
  const sorted = [...entries].sort(
    (a, b) => new Date(a.capturedAt) - new Date(b.capturedAt),
  );
  const groups = [];
  let current = null;

  for (const entry of sorted) {
    const sessionId = entry.sessionId || null;
    if (!current || current.sessionId !== sessionId) {
      current = { sessionId, entries: [] };
      groups.push(current);
    }
    current.entries.push(entry);
  }
  return groups;
}

let leafletPromise = null;

function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (leafletPromise) return leafletPromise;

  leafletPromise = new Promise((resolve, reject) => {
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css";
    css.crossOrigin = "anonymous";
    document.head.append(css);

    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js";
    script.crossOrigin = "anonymous";
    script.async = true;
    script.onload = () => {
      if (window.L) resolve(window.L);
      else reject(new Error("Leaflet konnte nicht initialisiert werden."));
    };
    script.onerror = () => reject(new Error("Kartenbibliothek konnte nicht geladen werden."));
    document.head.append(script);
  });
  return leafletPromise;
}

export class GpsMap {
  #element;
  #statusElement;
  #map = null;
  #currentMarker = null;
  #accuracyCircle = null;
  #routeLayer = null;
  #latest = null;
  #entries = [];
  #follow = true;
  #onFollowChange;

  constructor(element, statusElement, { onFollowChange } = {}) {
    this.#element = element;
    this.#statusElement = statusElement;
    this.#onFollowChange = onFollowChange;
  }

  get loaded() {
    return Boolean(this.#map);
  }

  get follow() {
    return this.#follow;
  }

  setFollow(value, { center = false } = {}) {
    this.#follow = Boolean(value);
    this.#onFollowChange?.(this.#follow);
    if (center) this.recenter();
  }

  async load() {
    if (this.#map) {
      this.#map.invalidateSize();
      return;
    }
    this.#setStatus("Karte wird geladen …");
    const L = await loadLeaflet();

    const standard = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    });
    const topo = L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
      maxZoom: 17,
      subdomains: "abc",
      attribution:
        'Kartendaten: &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, SRTM | Darstellung: &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)',
    });
    const satellite = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      {
        maxZoom: 19,
        attribution: "Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics",
      },
    );

    this.#map = L.map(this.#element, {
      layers: [standard],
      zoomControl: true,
      attributionControl: true,
      worldCopyJump: true,
    }).setView([20, 0], 2);

    L.control
      .layers(
        { Standard: standard, Topografisch: topo, Satellit: satellite },
        null,
        { position: "topright", collapsed: true },
      )
      .addTo(this.#map);
    L.control.scale({ imperial: false, position: "bottomleft" }).addTo(this.#map);

    this.#routeLayer = L.layerGroup().addTo(this.#map);
    this.#map.on("dragstart", () => {
      if (this.#follow) this.setFollow(false);
    });

    this.#element.classList.add("is-loaded");
    this.#setStatus(
      this.#latest
        ? "Karte geladen. Aktuelle Position wird angezeigt."
        : "Karte geladen. Ermittle deinen Standort, um die Position zu sehen.",
    );
    this.#renderRoute();
    if (this.#latest) this.updatePosition(this.#latest, { center: true });
    else if (this.#entries.length > 0) this.fitTrack();
    window.setTimeout(() => this.#map?.invalidateSize(), 50);
  }

  updatePosition(point, { center = false } = {}) {
    this.#latest = point;
    if (!this.#map || !point) return;
    const L = window.L;
    const latLng = [point.latitude, point.longitude];
    const heading = Number.isFinite(point.heading) ? point.heading : 0;

    const icon = L.divIcon({
      className: "gps-position-marker",
      html: `<span class="gps-position-dot" style="--heading:${heading}deg" aria-hidden="true"></span>`,
      iconSize: [34, 34],
      iconAnchor: [17, 17],
    });

    if (!this.#currentMarker) {
      this.#currentMarker = L.marker(latLng, {
        icon,
        keyboard: true,
        title: "Aktuelle Position",
      }).addTo(this.#map);
    } else {
      this.#currentMarker.setLatLng(latLng);
      this.#currentMarker.setIcon(icon);
    }
    this.#currentMarker.bindPopup(
      `<strong>Aktuelle Position</strong><br>${point.latitude.toFixed(6)}, ${point.longitude.toFixed(6)}` +
        (point.accuracy ? `<br>Genauigkeit: ±${Math.round(point.accuracy)} m` : ""),
    );

    if (point.accuracy) {
      if (!this.#accuracyCircle) {
        this.#accuracyCircle = L.circle(latLng, {
          radius: point.accuracy,
          color: "#62e6b5",
          weight: 1,
          fillColor: "#62e6b5",
          fillOpacity: 0.12,
        }).addTo(this.#map);
      } else {
        this.#accuracyCircle.setLatLng(latLng);
        this.#accuracyCircle.setRadius(point.accuracy);
      }
    } else if (this.#accuracyCircle) {
      this.#accuracyCircle.remove();
      this.#accuracyCircle = null;
    }

    if (center || this.#follow) {
      const zoom = Math.max(this.#map.getZoom(), 16);
      this.#map.flyTo(latLng, zoom, { duration: 0.7 });
    }
  }

  setEntries(entries) {
    this.#entries = entries;
    this.#renderRoute();
  }

  #renderRoute() {
    if (!this.#map || !this.#routeLayer) return;
    const L = window.L;
    this.#routeLayer.clearLayers();

    for (const group of groupEntriesBySession(this.#entries)) {
      const points = group.entries.map((entry) => [entry.latitude, entry.longitude]);
      if (points.length > 1) {
        L.polyline(points, {
          color: "#62e6b5",
          weight: 5,
          opacity: 0.92,
          lineJoin: "round",
          lineCap: "round",
        }).addTo(this.#routeLayer);
        L.polyline(points, {
          color: "#0b1220",
          weight: 9,
          opacity: 0.28,
          lineJoin: "round",
          lineCap: "round",
        }).addTo(this.#routeLayer).bringToBack();
      }
      group.entries.forEach((entry, index) => {
        const isStart = index === 0;
        const isEnd = index === group.entries.length - 1 && group.entries.length > 1;
        const marker = L.circleMarker([entry.latitude, entry.longitude], {
          radius: isStart || isEnd ? 7 : 4,
          color: "#0b1220",
          weight: 2,
          fillColor: isStart ? "#86b8ff" : isEnd ? "#ff8d9a" : "#62e6b5",
          fillOpacity: 1,
        }).addTo(this.#routeLayer);
        marker.bindPopup(
          `<strong>${isStart ? "Start" : isEnd ? "Ende" : "GPS-Punkt"}</strong><br>` +
            `${entry.latitude.toFixed(6)}, ${entry.longitude.toFixed(6)}<br>` +
            `${new Date(entry.capturedAt).toLocaleString("de-DE")}`,
        );
      });
    }
  }

  recenter() {
    if (!this.#map || !this.#latest) return false;
    this.#map.flyTo([this.#latest.latitude, this.#latest.longitude], Math.max(this.#map.getZoom(), 16), {
      duration: 0.7,
    });
    return true;
  }

  fitTrack() {
    if (!this.#map) return false;
    const points = this.#entries.map((entry) => [entry.latitude, entry.longitude]);
    if (this.#latest) points.push([this.#latest.latitude, this.#latest.longitude]);
    if (points.length === 0) return false;
    if (points.length === 1) {
      this.#map.flyTo(points[0], 16, { duration: 0.7 });
    } else {
      this.#map.flyToBounds(points, { padding: [36, 36], duration: 0.7 });
    }
    return true;
  }

  async toggleFullscreen(container) {
    if (!this.#map) return false;
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else if (container.requestFullscreen) {
      await container.requestFullscreen();
    } else {
      return false;
    }
    window.setTimeout(() => this.#map?.invalidateSize(), 150);
    return true;
  }

  #setStatus(text) {
    if (this.#statusElement) this.#statusElement.textContent = text;
  }
}
