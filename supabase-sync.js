/**
 * Optionale Supabase-Synchronisierung.
 *
 * Die App bleibt ohne Cloud vollständig funktionsfähig. Der Supabase-Client
 * wird erst bei Bedarf dynamisch geladen, damit die lokale PWA auch offline
 * und ohne externe Abhängigkeiten startet.
 */
export class SupabaseSync {
  #client = null;
  #configKey = "";

  async #getClient({ url, anonKey }) {
    const cleanUrl = String(url || "").trim().replace(/\/$/, "");
    const cleanKey = String(anonKey || "").trim();
    if (!cleanUrl || !cleanKey) {
      throw new Error("Bitte Supabase-URL und Publishable-/Anon-Key eintragen.");
    }
    let parsed;
    try {
      parsed = new URL(cleanUrl);
    } catch {
      throw new Error("Die Supabase-URL ist ungültig.");
    }
    if (parsed.protocol !== "https:" && parsed.hostname !== "localhost") {
      throw new Error("Die Supabase-URL muss HTTPS verwenden (außer localhost).");
    }

    const configKey = `${cleanUrl}|${cleanKey}`;
    if (this.#client && this.#configKey === configKey) return this.#client;

    const { createClient } = await import(
      "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm"
    );
    this.#client = createClient(cleanUrl, cleanKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
    this.#configKey = configKey;
    return this.#client;
  }

  async login(config, email, password) {
    const client = await this.#getClient(config);
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data.user;
  }

  async register(config, email, password, username) {
    const client = await this.#getClient(config);
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: { data: { username: String(username || "").trim() } },
    });
    if (error) throw error;
    return data;
  }

  async logout(config) {
    const client = await this.#getClient(config);
    const { error } = await client.auth.signOut();
    if (error) throw error;
  }

  async currentUser(config) {
    const client = await this.#getClient(config);
    const { data, error } = await client.auth.getUser();
    if (error) throw error;
    return data.user;
  }

  /**
   * Lädt nicht synchronisierte lokale Punkte hoch und holt anschließend die
   * letzten 14 Tage vom Server. Die RLS-Policies aus Schema.sql stellen
   * sicher, dass jeder Benutzer nur die eigenen Datensätze sieht.
   */
  async sync(config, localEntries) {
    const client = await this.#getClient(config);
    const user = await this.currentUser(config);
    if (!user) throw new Error("Bitte zuerst bei Supabase anmelden.");

    const pending = localEntries.filter((entry) => !entry.synced);
    let uploaded = 0;

    if (pending.length > 0) {
      const records = pending.map((entry) => ({
        latitude: entry.latitude,
        longitude: entry.longitude,
        accuracy: entry.accuracy,
        altitude: entry.altitude,
        speed: entry.speed,
        heading: entry.heading,
        captured_at: entry.capturedAt,
        coordinate_system: "WGS84",
        source: entry.source || "GPS Logger PWA",
        status: "recorded",
        // user_id wird bewusst nicht gesendet: Default ist auth.uid().
      }));
      const { error } = await client.from("gps_positions").insert(records);
      if (error) throw error;
      uploaded = pending.length;
    }

    const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await client
      .from("gps_positions")
      .select("id, latitude, longitude, accuracy, altitude, speed, heading, captured_at, source")
      .gte("captured_at", since)
      .order("captured_at", { ascending: true })
      .limit(5000);
    if (error) {
      // Upload war ggf. bereits erfolgreich. Die IDs trotzdem zurückgeben,
      // damit die App diese Punkte als synchronisiert markiert und beim
      // nächsten Versuch keine Duplikate erzeugt.
      return {
        user,
        uploaded,
        uploadedIds: pending.map((entry) => entry.id),
        remoteEntries: [],
        warning: `Upload erfolgreich, Abruf der letzten 14 Tage fehlgeschlagen: ${error.message}`,
      };
    }

    const remoteEntries = (data || []).map((row) => ({
      id: `remote-${row.id}`,
      latitude: row.latitude,
      longitude: row.longitude,
      accuracy: row.accuracy,
      altitude: row.altitude,
      speed: row.speed,
      heading: row.heading,
      capturedAt: row.captured_at,
      source: row.source || "Supabase",
      sessionId: null,
      synced: true,
    }));

    return {
      user,
      uploaded,
      uploadedIds: pending.map((entry) => entry.id),
      remoteEntries,
    };
  }
}
