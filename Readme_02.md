GPS_Logger – Supabase-Anbindung
Dateien
dbconnection.js: ES-Modul mit Klassen SupabaseConnection, AuthService und GpsRepository.
schema.sql: Tabellen, Indizes, Trigger und Row Level Security.
Einrichtung
Im Supabase SQL Editor den Inhalt von schema.sql ausführen.
In dbconnection.js url und anonKey in supabaseConfig eintragen.
Nur den öffentlichen Publishable/anon Key verwenden – niemals service_role.
dbconnection.js als ES-Modul importieren. Die Anwendung muss über HTTPS oder localhost laufen.
Beispiel
import { connection, authService, gpsRepository } from "./dbconnection.js";

await connection.testConnection();
await authService.login({ email: "user@example.com", password: "..." });

// Nach navigator.geolocation.getCurrentPosition:
await gpsRepository.savePosition(position);

// Letzte 14 Tage des angemeldeten Benutzers:
const positions = await gpsRepository.getRecentPositions(14);
Hinweis
Supabase Auth verwendet E-Mail und Passwort. Das Profil enthält zusätzlich den Benutzernamen aus user_metadata.username. Je nach Supabase-Auth-Einstellung muss die E-Mail nach der Registrierung bestätigt werden, bevor eine Sitzung besteht. Die RLS-Policies begrenzen GPS-Abfragen auf auth.uid().