-- University Room Booking System — initial schema
-- Apply in the Supabase Dashboard: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run: objects are created IF NOT EXISTS / OR REPLACE where possible.
-- Overlap protection: PostgreSQL exclusion constraint (GiST) on half-open
-- tstzrange(start_at, end_at), active only for status pending/approved.
-- Adjacent bookings (one ends 12:00, next starts 12:00) are allowed.

create extension if not exists "pgcrypto";
create extension if not exists "btree_gist";

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- Generic updated_at maintenance.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles: one row per Supabase Auth user
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  student_id text,
  role text not null default 'student' check (role in ('student', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Nobody may change a role through the application. Admin promotion happens
-- only through the Supabase Dashboard (direct SQL), never via the app.
create or replace function public.prevent_role_change()
returns trigger
language plpgsql
as $$
begin
  if old.role is distinct from new.role then
    raise exception 'Role changes are not allowed through the application';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_prevent_role_change on public.profiles;
create trigger profiles_prevent_role_change
  before update on public.profiles
  for each row execute function public.prevent_role_change();

-- ---------------------------------------------------------------------------
-- rooms: university room inventory (sample records until verified)
-- ---------------------------------------------------------------------------

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique,
  room_name text not null,
  room_type text not null check (room_type in ('classroom', 'lab', 'seminar_room')),
  building text,
  floor text,
  capacity integer not null check (capacity > 0),
  equipment text[] not null default '{}',
  description text,
  is_active boolean not null default true,
  is_demo boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists rooms_type_idx on public.rooms (room_type);
create index if not exists rooms_active_idx on public.rooms (is_active);

-- ---------------------------------------------------------------------------
-- bookings: room booking requests and their lifecycle
-- ---------------------------------------------------------------------------

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id),
  user_id uuid not null references public.profiles (id),
  purpose text not null,
  start_at timestamptz not null,
  end_at timestamptz not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  review_note text,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_at > start_at)
);

create index if not exists bookings_room_start_idx on public.bookings (room_id, start_at);
create index if not exists bookings_user_start_idx on public.bookings (user_id, start_at);

-- Overlap rule, enforced by the database (race-proof):
-- pending and approved bookings block the same room for overlapping times.
-- rejected and cancelled bookings do not block. tstzrange is half-open '[)',
-- so back-to-back bookings (10:00-12:00 then 12:00-13:00) do not conflict.
alter table public.bookings
  drop constraint if exists bookings_no_overlap;
alter table public.bookings
  add constraint bookings_no_overlap
  exclude using gist (
    room_id with =,
    tstzrange(start_at, end_at) with &&
  )
  where (status in ('pending', 'approved'));

drop trigger if exists bookings_set_updated_at on public.bookings;
create trigger bookings_set_updated_at
  before update on public.bookings
  for each row execute function public.set_updated_at();

-- A booking may only target an active room.
create or replace function public.enforce_booking_insert()
returns trigger
language plpgsql
as $$
begin
  if not exists (
    select 1 from public.rooms where id = new.room_id and is_active
  ) then
    raise exception 'Room is not available for booking';
  end if;
  return new;
end;
$$;

drop trigger if exists bookings_enforce_insert on public.bookings;
create trigger bookings_enforce_insert
  before insert on public.bookings
  for each row execute function public.enforce_booking_insert();

-- Field-level update rules (RLS policies alone cannot restrict which columns
-- change). Admins: only pending -> approved/rejected, only review fields.
-- Students: only pending/approved -> cancelled, nothing else may change.
-- The trigger also stamps reviewed_by/reviewed_at and cancelled_at itself,
-- so client-supplied values for those fields are never trusted.
create or replace function public.enforce_booking_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_admin() then
    if old.status <> 'pending' then
      raise exception 'Only pending bookings can be reviewed';
    end if;
    if new.status not in ('approved', 'rejected') then
      raise exception 'Admins can only approve or reject a booking';
    end if;
    if new.room_id is distinct from old.room_id
      or new.user_id is distinct from old.user_id
      or new.purpose is distinct from old.purpose
      or new.start_at is distinct from old.start_at
      or new.end_at is distinct from old.end_at
      or new.cancelled_at is distinct from old.cancelled_at then
      raise exception 'Admins cannot change booking details';
    end if;
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
    return new;
  else
    if old.status not in ('pending', 'approved') then
      raise exception 'Only pending or approved bookings can be cancelled';
    end if;
    if new.status <> 'cancelled' then
      raise exception 'Students can only cancel their own booking';
    end if;
    if new.room_id is distinct from old.room_id
      or new.user_id is distinct from old.user_id
      or new.purpose is distinct from old.purpose
      or new.start_at is distinct from old.start_at
      or new.end_at is distinct from old.end_at
      or new.reviewed_by is distinct from old.reviewed_by
      or new.reviewed_at is distinct from old.reviewed_at
      or new.review_note is distinct from old.review_note then
      raise exception 'Only cancellation is allowed';
    end if;
    new.cancelled_at := now();
    return new;
  end if;
end;
$$;

drop trigger if exists bookings_enforce_update on public.bookings;
create trigger bookings_enforce_update
  before update on public.bookings
  for each row execute function public.enforce_booking_update();

-- Admin check used inside RLS policies. SECURITY DEFINER so it can read
-- profiles without recursing into the profiles RLS policies.
-- NOTE: this must stay AFTER the profiles table is created. SQL-language
-- functions are validated at creation time, so referencing public.profiles
-- before the table exists fails with 42P01.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.bookings enable row level security;

-- profiles
drop policy if exists "Profiles: read own or admin" on public.profiles;
create policy "Profiles: read own or admin" on public.profiles
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "Profiles: insert own as student" on public.profiles;
create policy "Profiles: insert own as student" on public.profiles
  for insert with check (auth.uid() = id and role = 'student');

drop policy if exists "Profiles: update own" on public.profiles;
create policy "Profiles: update own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- rooms: anyone (including logged-out visitors) may read active rooms;
-- admins also see inactive rooms. No insert/update/delete through the app.
drop policy if exists "Rooms: read active or admin" on public.rooms;
create policy "Rooms: read active or admin" on public.rooms
  for select using (is_active or public.is_admin());

-- bookings
drop policy if exists "Bookings: read own or admin" on public.bookings;
create policy "Bookings: read own or admin" on public.bookings
  for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists "Bookings: insert own pending" on public.bookings;
create policy "Bookings: insert own pending" on public.bookings
  for insert with check (user_id = auth.uid() and status = 'pending');

drop policy if exists "Bookings: update own to cancel" on public.bookings;
create policy "Bookings: update own to cancel" on public.bookings
  for update
  using (user_id = auth.uid() and status in ('pending', 'approved'))
  with check (user_id = auth.uid() and status = 'cancelled');

drop policy if exists "Bookings: admin review" on public.bookings;
create policy "Bookings: admin review" on public.bookings
  for update
  using (public.is_admin() and status = 'pending')
  with check (public.is_admin() and status in ('approved', 'rejected'));

-- ---------------------------------------------------------------------------
-- Table-level privileges for the PostgREST roles (anon / authenticated)
-- ---------------------------------------------------------------------------
-- RLS policies alone are NOT enough: without these grants PostgREST returns
-- 42501 "permission denied for table ..." even when a policy would allow
-- the row. The grants open the table-level door; the RLS policies above
-- still decide which rows each user may read, insert or update.
-- No DELETE grants: the app never deletes rows.
grant select on public.rooms to anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.bookings to authenticated;
