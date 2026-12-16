const EARTH_RADIUS_M = 6_371_008.8;

export function isValidCoordinate(latitude, longitude) {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

export function haversineMeters(a, b) {
  if (!a || !b || !isValidCoordinate(a.latitude, a.longitude) || !isValidCoordinate(b.latitude, b.longitude)) {
    return 0;
  }
  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);
  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function totalDistanceMeters(entries) {
  const sorted = [...entries].sort(
    (a, b) => new Date(a.capturedAt) - new Date(b.capturedAt),
  );
  let total = 0;
  for (let i = 1; i < sorted.length; i += 1) {
    // Nur innerhalb derselben Tracking-Session verbinden, damit Sprünge
    // zwischen getrennten Aufzeichnungen die Strecke nicht verfälschen.
    if (sorted[i].sessionId && sorted[i].sessionId === sorted[i - 1].sessionId) {
      total += haversineMeters(sorted[i - 1], sorted[i]);
    }
  }
  return total;
}

export function formatDistance(meters) {
  if (!Number.isFinite(meters) || meters <= 0) return "0 m";
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toLocaleString("de-DE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} km`;
}

export function formatDuration(milliseconds) {
  if (!Number.isFinite(milliseconds) || milliseconds <= 0) return "0:00";
  const totalSeconds = Math.floor(milliseconds / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = hours > 0 ? String(minutes).padStart(2, "0") : String(minutes);
  const ss = String(seconds).padStart(2, "0");
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function entriesToGpx(entries, name = "GPS Logger") {
  const sorted = [...entries].sort(
    (a, b) => new Date(a.capturedAt) - new Date(b.capturedAt),
  );
  const segments = [];
  let currentSegment = [];
  let currentSession = undefined;
  for (const entry of sorted) {
    const session = entry.sessionId || null;
    if (currentSegment.length > 0 && session !== currentSession) {
      segments.push(currentSegment);
      currentSegment = [];
    }
    currentSession = session;
    currentSegment.push(entry);
  }
  if (currentSegment.length > 0) segments.push(currentSegment);

  const renderedSegments = segments
    .map((segment) => {
      const points = segment
        .map((entry) => {
          const elevation = Number.isFinite(entry.altitude)
            ? `\n        <ele>${entry.altitude}</ele>`
            : "";
          return `      <trkpt lat="${entry.latitude}" lon="${entry.longitude}">${elevation}\n        <time>${escapeXml(entry.capturedAt)}</time>\n      </trkpt>`;
        })
        .join("\n");
      return `    <trkseg>\n${points}\n    </trkseg>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="GPS Logger" xmlns="http://www.topografix.com/GPX/1/1">\n  <metadata>\n    <name>${escapeXml(name)}</name>\n    <time>${new Date().toISOString()}</time>\n  </metadata>\n  <trk>\n    <name>${escapeXml(name)}</name>\n${renderedSegments}\n  </trk>\n</gpx>\n`;
}

export function entriesToCsv(entries) {
  const header = [
    "captured_at",
    "latitude",
    "longitude",
    "accuracy_m",
    "altitude_m",
    "speed_mps",
    "heading_deg",
    "source",
    "session_id",
    "synced",
  ];
  const quote = (value) => {
    if (value === null || value === undefined) return "";
    const text = String(value);
    return /[",\n;]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  const rows = [...entries]
    .sort((a, b) => new Date(a.capturedAt) - new Date(b.capturedAt))
    .map((entry) =>
      [
        entry.capturedAt,
        entry.latitude,
        entry.longitude,
        entry.accuracy,
        entry.altitude,
        entry.speed,
        entry.heading,
        entry.source,
        entry.sessionId,
        entry.synced ? "true" : "false",
      ]
        .map(quote)
        .join(","),
    );
  return [header.join(","), ...rows].join("\n") + "\n";
}
