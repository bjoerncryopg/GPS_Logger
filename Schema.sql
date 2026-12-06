/**
 * GPS_Logger - Supabase Datenbankzugriff
 * Objektorientierte Client-Implementierung für Browser (ES Modules).
 *
 * Voraussetzung:
 *   Supabase-Projekt URL und öffentlicher anon/publishable Key eintragen.
 *   SQL aus schema.sql einmalig im Supabase SQL Editor ausführen.
 *
 * Niemals den service_role Key im Browser verwenden!
 */
import { createClient } from
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

export class SupabaseConnection {
  #client;
  #url;
  #key;

  constructor({ url, anonKey }) {
    if (!url || !anonKey) {
      throw new Error("SUPABASE_URL und SUPABASE_ANON_KEY müssen gesetzt sein.");
    }
    this.#url = url;
    this.#key = anonKey;
    this.#client = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
  }

  get client() {
    return this.#client;
  }

  async testConnection() {
    const { data, error } = await this.#client.auth.getSession();
    if (error) throw error;
    return { connected: true, authenticated: Boolean(data.session), session: data.session };
  }

  async getCurrentUser() {
    const { data, error } = await this.#client.auth.getUser();
    if (error) throw error;
    return data.user;
  }
}

export class AuthService {
  constructor(connection) {
    this.db = connection.client;
  }

  async register({ email, password, username }) {
    if (!email || !password || !username) {
      throw new Error("E-Mail, Kennwort und Benutzername sind erforderlich.");
    }
    const { data, error } = await this.db.auth.signUp({
      email,
      password,
      options: { data: { username: username.trim() } }
    });
    if (error) throw error;
    return data;
  }

  async login({ email, password }) {
    const { data, error } = await this.db.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  }

  async logout() {
    const { error } = await this.db.auth.signOut();
    if (error) throw error;
  }

  async currentUser() {
    const { data, error } = await this.db.auth.getUser();
    if (error) throw error;
    return data.user;
  }
}

export class GpsRepository {
  constructor(connection, tableName = "gps_positions") {
    this.db = connection.client;
    this.table = tableName;
  }

  /**
   * Speichert eine Position. user_id wird serverseitig aus auth.uid()
   * in der Datenbank gesetzt und darf nicht vom Browser vorgegeben werden.
   */
  async savePosition(position, source = "Browser Geolocation API") {
    const user = await this.#requireUser();
    const coords = position?.coords ?? position;

    const latitude = Number(coords.latitude);
    const longitude = Number(coords.longitude);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
        !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      throw new Error("Ungültige GPS-Koordinaten.");
    }

    const record = {
      latitude,
      longitude,
      accuracy: this.#nullableNumber(coords.accuracy),
      altitude: this.#nullableNumber(coords.altitude),
      speed: this.#nullableNumber(coords.speed),
      heading: this.#nullableNumber(coords.heading),
      captured_at: position?.timestamp
        ? new Date(position.timestamp).toISOString()
        : new Date().toISOString(),
      coordinate_system: "WGS84",
      source,
      status: "recorded"
    };

    // user_id bewusst nicht mitsenden: Default auth.uid() in SQL.
    const { data, error } = await this.db
      .from(this.table)
      .insert(record)
      .select()
      .single();

    if (error) throw error;
    if (data.user_id !== user.id) {
      throw new Error("Sicherheitsprüfung fehlgeschlagen: Benutzer stimmt nicht überein.");
    }
    return data;
  }

  async getRecentPositions(days = 14, limit = 5000) {
    await this.#requireUser();
    const safeDays = Math.max(1, Math.min(Number(days) || 14, 3650));
    const safeLimit = Math.max(1, Math.min(Number(limit) || 5000, 10000));
    const since = new Date(Date.now() - safeDays * 86400000).toISOString();

    const { data, error } = await this.db
      .from(this.table)
      .select("*")
      .gte("captured_at", since)
      .order("captured_at", { ascending: false })
      .limit(safeLimit);

    if (error) throw error;
    return data;
  }

  async deletePosition(id) {
    await this.#requireUser();
    const { data, error } = await this.db
      .from(this.table)
      .delete()
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async #requireUser() {
    const { data, error } = await this.db.auth.getUser();
    if (error) throw error;
    if (!data.user) throw new Error("Bitte zuerst anmelden.");
    return data.user;
  }

  #nullableNumber(value) {
    if (value === null || value === undefined || value === "") return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }
}

// Projektkonfiguration: Werte im Supabase Dashboard unter Project Settings > API.
export const supabaseConfig = Object.freeze({
  url: "https://YOUR_PROJECT_ID.supabase.co",
  anonKey: "YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY"
});

// Direkt verwendbare Instanzen:
export const connection = new SupabaseConnection(supabaseConfig);
export const authService = new AuthService(connection);
export const gpsRepository = new GpsRepository(connection);
