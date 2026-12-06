-- GPS_Logger: GPS-Daten der letzten 14 Tage je Supabase-Benutzer
-- Datenmodell abgeleitet aus exampledata.xml
-- Ausfuehren im Supabase SQL Editor.

create table if not exists public.gps_locations (
    id bigint generated always as identity primary key,
    user_id uuid not null references auth.users(id) on delete cascade,
    username text,
    email text,
    latitude double precision not null check (latitude between -90 and 90),
    longitude double precision not null check (longitude between -180 and 180),
    accuracy double precision check (accuracy is null or accuracy >= 0),
    captured_at timestamptz not null,
    coordinate_system text not null default 'WGS84',
    source text,
    status text
);

create index if not exists gps_locations_user_captured_at_idx
    on public.gps_locations (user_id, captured_at desc);

alter table public.gps_locations enable row level security;

-- Benutzer duerfen nur eigene GPS-Datensaetze lesen.
drop policy if exists "Users can read their own GPS locations"
    on public.gps_locations;

create policy "Users can read their own GPS locations"
    on public.gps_locations
    for select
    to authenticated
    using (auth.uid() = user_id);

-- Optional: Benutzer duerfen GPS-Datensaetze nur fuer sich selbst einfuegen.
drop policy if exists "Users can insert their own GPS locations"
    on public.gps_locations;

create policy "Users can insert their own GPS locations"
    on public.gps_locations
    for insert
    to authenticated
    with check (auth.uid() = user_id);

-- Abfrage fuer den aktuell angemeldeten Benutzer:
-- Zeitraum: rollierende letzte 14 Tage ab jetzt.
select
    id,
    user_id,
    username,
    email,
    latitude,
    longitude,
    accuracy,
    captured_at,
    coordinate_system,
    source,
    status
from public.gps_locations
where user_id = auth.uid()
  and captured_at >= now() - interval '14 days'
  and captured_at <= now()
order by captured_at asc;

-- Alternative fuer administrative Auswertung eines bestimmten Benutzers:
-- Nur im SQL Editor / mit entsprechend berechtigter Rolle verwenden.
-- Parameter ersetzen: '00000000-0000-0000-0000-000000000000'
--
-- select id, user_id, username, email, latitude, longitude, accuracy,
--        captured_at, coordinate_system, source, status
-- from public.gps_locations
-- where user_id = '00000000-0000-0000-0000-000000000000'::uuid
--   and captured_at >= now() - interval '14 days'
--   and captured_at <= now()
-- order by captured_at asc;
