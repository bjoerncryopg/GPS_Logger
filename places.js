import { isValidCoordinate } from "./geo.js";

export const PLACE_CATEGORIES = ["Sehenswürdigkeit", "Natur", "Essen", "Parkplatz", "Treffpunkt", "Sonstiges"];

export function createPlace({ name, category, note, latitude, longitude, accuracy, photoDataUrl, capturedAt }) {
  const cleanName = String(name || "").trim();
  if (!cleanName) throw new Error("Name fehlt");
  if (!isValidCoordinate(Number(latitude), Number(longitude))) throw new Error("Ungültige Koordinaten");
  if (!photoDataUrl || !String(photoDataUrl).startsWith("data:image/")) throw new Error("Foto fehlt");
  return {
    id: globalThis.crypto?.randomUUID?.() || `place-${Date.now()}`,
    name: cleanName,
    category: PLACE_CATEGORIES.includes(category) ? category : "Sonstiges",
    note: String(note || "").trim(),
    latitude: Number(latitude),
    longitude: Number(longitude),
    accuracy: accuracy == null ? null : Number(accuracy),
    photoDataUrl,
    capturedAt: capturedAt || new Date().toISOString(),
  };
}

export function placesToJson(places) {
  return JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), places }, null, 2);
}

export function placesToGpx(places) {
  const esc = (v) => String(v ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  const points = places.map((p) => `  <wpt lat="${p.latitude}" lon="${p.longitude}"><name>${esc(p.name)}</name><desc>${esc(p.category)}${p.note ? ` – ${esc(p.note)}` : ""}</desc><time>${esc(p.capturedAt)}</time></wpt>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="GPS Logger" xmlns="http://www.topografix.com/GPX/1/1">\n${points}\n</gpx>\n`;
}

export async function compressPhoto(file, { maxSize = 1280, quality = 0.82 } = {}) {
  if (!file || !file.type?.startsWith("image/")) throw new Error("Bitte ein Foto auswählen");
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return canvas.toDataURL("image/jpeg", quality);
}
