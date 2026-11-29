-- Audit fixes (2026-11-30 security audit): M1 booking spam throttle,
-- L1 past-date bookings, L2 forged review fields on INSERT, L3 admin-only
-- storage DELETE policy, L4 room-images bucket limits, L9 purpose length.
-- (L6 security headers is the vercel.json change, not SQL.)
-- Apply in the Supabase Dashboard: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run: the trigger function is CREATE OR REPLACE, the
-- constraint is guarded by a pg_constraint check, the policy is dropped
-- first, and the bucket update is a plain UPDATE.

-- (M1 + L1 + L2) Extend the booking INSERT guard: keep the existing
-- active-room check, and also cap pending bookings per user, reject
-- bookings that start in the past, and strip any client-supplied
-- review/cancellation fields (the UPDATE trigger already stamps those
-- itself, so they must never be settable on INSERT).
create or replace function public.enforce_booking_insert()
returns trigger
language plpgsql
as $$
begin
  -- L2: review and cancellation fields are never trusted from the
  -- client on INSERT.
  new.reviewed_by := null;
  new.reviewed_at := null;
  new.review_note := null;
  new.cancelled_at := null;

  -- L1: bookings cannot start in the past (1-hour grace for same-day
  -- bookings made slightly late).
  if new.start_at < now() - interval '1 hour' then
    raise exception 'Bookings cannot start in the past.';
  end if;

  -- M1: at most 10 pending requests per user. The live seed has at
  -- most 6 pending per student, and the demo creates 1-2, so 10 never
  -- blocks legitimate use — it only stops spam.
  if (
    select count(*) from public.bookings
    where user_id = new.user_id and status = 'pending'
  ) >= 10 then
    raise exception 'You already have 10 pending booking requests. Cancel one or wait for a decision before sending another.';
  end if;

  -- Existing check: a booking may only target an active room.
  if not exists (
    select 1 from public.rooms where id = new.room_id and is_active
  ) then
    raise exception 'Room is not available for booking';
  end if;
  return new;
end;
$$;

-- The trigger itself is unchanged (created in 001_init.sql) and keeps
-- working because the function name and signature are unchanged.

-- (L9) Purpose must be 1-500 non-blank characters. Existing live
-- purposes are all short, so the constraint validates on the current
-- database.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.bookings'::regclass
      and conname = 'bookings_purpose_length'
  ) then
    alter table public.bookings
      add constraint bookings_purpose_length
      check (char_length(btrim(purpose)) between 1 and 500);
  end if;
end $$;

-- (L3) Let admins delete room photos from Storage. Until this policy
-- exists, remove() matches zero rows and reports success while the
-- file stays in the public bucket.
drop policy if exists "Room images: admin delete" on storage.objects;
create policy "Room images: admin delete" on storage.objects
  for delete using (
    bucket_id = 'room-images'
    and public.is_admin()
  );

-- (L3, continued) The DELETE policy alone is not enough: the Storage
-- server must be able to SELECT an object before it can delete it, so
-- without a SELECT policy remove() matches zero rows and reports
-- success while the file stays (verified live 2026-11-30). Admins may
-- list/read room-images objects through the API; public reads still
-- work through the public bucket URLs.
drop policy if exists "Room images: admin read" on storage.objects;
create policy "Room images: admin read" on storage.objects
  for select using (
    bucket_id = 'room-images'
    and public.is_admin()
  );

-- (L4) Bucket-level limits for room photos (the 5 MB / image-only
-- checks in the app are client-side only). Idempotent plain UPDATE.
update storage.buckets
  set file_size_limit = 5242880,
      allowed_mime_types = '{image/jpeg,image/png,image/webp}'
  where id = 'room-images';
