-- GPS_Logger: Supabase PostgreSQL DDL
-- Im Supabase Dashboard > SQL Editor einmalig ausführen.
-- Benutzerauthentifizierung erfolgt über Supabase Auth (auth.users).

create extension if not exists pgcrypto;

-- Benutzerprofil; die UUID entspricht auth.users.id.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- GPS-Messwerte passend zu exampledata.xml und index.html.
create table if not exists public.gps_positions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users(id) on delete cascade,
  latitude double precision not null
    check (latitude between -90 and 90),
  longitude double precision not null
    check (longitude between -180 and 180),
  accuracy double precision check (accuracy is null or accuracy >= 0),
  altitude double precision,
  speed double precision check (speed is null or speed >= 0),
  heading double precision check (heading is null or heading >= 0 and heading < 360),
  captured_at timestamptz not null default now(),
  coordinate_system text not null default 'WGS84',
  source text not null default 'Browser Geolocation API',
  status text not null default 'recorded',
  created_at timestamptz not null default now()
);

create index if not exists gps_positions_user_captured_idx
  on public.gps_positions (user_id, captured_at desc);

create index if not exists profiles_username_idx
  on public.profiles (username);

-- Profil automatisch beim Anlegen eines Auth-Benutzers erzeugen.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_username text;
begin
  requested_username := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'username'), ''),
    split_part(new.email, '@', 1)
  );

  insert into public.profiles (id, username, email)
  values (new.id, requested_username, new.email)
  on conflict (id) do update
    set email = excluded.email;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- RLS aktivieren.
alter table public.profiles enable row level security;
alter table public.gps_positions enable row level security;

-- Benutzer können nur das eigene Profil lesen und ändern.
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()));

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- GPS-Datensätze sind strikt auf den angemeldeten Benutzer beschränkt.
drop policy if exists "gps_select_own" on public.gps_positions;
create policy "gps_select_own"
  on public.gps_positions for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "gps_insert_own" on public.gps_positions;
create policy "gps_insert_own"
  on public.gps_positions for insert
  to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "gps_delete_own" on public.gps_positions;
create policy "gps_delete_own"
  on public.gps_positions for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- Keine direkte Änderung fremder GPS-Datensätze; Update-Policy nur bei Bedarf ergänzen.
grant select, update on public.profiles to authenticated;
grant select, insert, delete on public.gps_positions to authenticated;
