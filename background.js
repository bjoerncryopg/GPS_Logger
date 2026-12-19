// Adapter for @capacitor-community/background-geolocation.
// In the browser/PWA the plugin is absent and callers fall back to
// navigator.geolocation.watchPosition (foreground only).

export function getBackgroundPlugin(scope = globalThis) {
  return scope?.Capacitor?.Plugins?.BackgroundGeolocation || null;
}

export function isBackgroundAvailable(scope = globalThis) {
  const plugin = getBackgroundPlugin(scope);
  return Boolean(plugin && typeof plugin.addWatcher === "function");
}

export function normalizeBackgroundLocation(location) {
  if (!location) return null;
  const timestamp = Number(location.time) || Date.now();
  return {
    coords: {
      latitude: Number(location.latitude),
      longitude: Number(location.longitude),
      accuracy: location.accuracy == null ? null : Number(location.accuracy),
      altitude: location.altitude == null ? null : Number(location.altitude),
      speed: location.speed == null ? null : Number(location.speed),
      heading: location.bearing == null ? null : Number(location.bearing),
    },
    timestamp,
  };
}

export async function startBackgroundWatcher({ onLocation, onError, distanceFilter = 5 }, scope = globalThis) {
  const plugin = getBackgroundPlugin(scope);
  if (!plugin) throw new Error("BackgroundGeolocation plugin unavailable");
  const id = await plugin.addWatcher(
    {
      backgroundTitle: "GPS Logger zeichnet auf",
      backgroundMessage: "Standortaufzeichnung läuft. Tippen, um die App zu öffnen.",
      requestPermissions: true,
      stale: false,
      distanceFilter,
    },
    (location, error) => {
      if (error) {
        onError?.(error);
        return;
      }
      const normalized = normalizeBackgroundLocation(location);
      if (normalized) onLocation?.(normalized);
    },
  );
  return id;
}

export async function stopBackgroundWatcher(id, scope = globalThis) {
  const plugin = getBackgroundPlugin(scope);
  if (!plugin || !id) return;
  await plugin.removeWatcher({ id });
}
