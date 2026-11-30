-- Audit #2 fixes (2026-11-30): M2 forged cancel fields on INSERT,
-- L8 admin room-update column restrictions, L11 student withdraw of a
-- cancellation request.
-- Apply in the Supabase Dashboard: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run: both trigger functions are CREATE OR REPLACE, the
-- rooms trigger is dropped first, and the policy is dropped first.
-- No data is changed: existing rows are untouched by every statement here.

-- (M2) Extend the booking INSERT guard (migration 005) to also strip
-- the two cancellation-request columns added by migration 006. The
-- rest of the function is unchanged (past-date check, 10-pending cap,
-- L2 nulls, active-room check).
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

  -- M2: the cancellation-request fields are stamped by the UPDATE
  -- trigger only — an INSERT carrying them must not land with a
  -- forged request (or a forged request time) in the admin queue.
  new.cancel_requested := false;
  new.cancel_requested_at := null;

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

-- The insert trigger itself is unchanged (created in 001_init.sql) and
-- keeps working because the function name and signature are unchanged.

-- (L8) A BEFORE UPDATE trigger on rooms: an admin update may change
-- only the columns the admin UI edits (room_name, room_type, capacity,
-- building, floor, equipment, is_active, image_url). The room code
-- (the room's identity — slugs and links derive from it) and the demo
-- flag may never change through the API. No image_url validation is
-- added here: the audit only suggested it as optional, and existing
-- live URLs were not all verified against a strict pattern.
create or replace function public.enforce_room_update()
returns trigger
language plpgsql
as $$
begin
  if new.room_code is distinct from old.room_code then
    raise exception 'Room code cannot be changed';
  end if;
  if new.is_demo is distinct from old.is_demo then
    raise exception 'Room demo flag cannot be changed';
  end if;
  return new;
end;
$$;

drop trigger if exists rooms_enforce_update on public.rooms;
create trigger rooms_enforce_update
  before update on public.rooms
  for each row execute function public.enforce_room_update();

-- (L11) Let a student withdraw a cancellation request they sent
-- earlier. The student branch of the update trigger gains an S3 case
-- (after the existing S2 request case): cancel_requested true -> false
-- on their OWN pending/approved booking, clearing the request time,
-- with the same "nothing else may change" checks as S2. Everything
-- else in this function is unchanged — in particular, a student still
-- cannot cancel an approved booking directly (S1 stays pending-only)
-- and still cannot change status or any other field.
create or replace function public.enforce_booking_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_admin() then
    -- C1: approve a cancellation request — status becomes cancelled.
    if old.cancel_requested and new.status = 'cancelled' then
      if old.status not in ('pending', 'approved') then
        raise exception 'Only pending or approved bookings can be cancelled';
      end if;
      if new.room_id is distinct from old.room_id
        or new.user_id is distinct from old.user_id
        or new.purpose is distinct from old.purpose
        or new.start_at is distinct from old.start_at
        or new.end_at is distinct from old.end_at
        or new.reviewed_by is distinct from old.reviewed_by
        or new.reviewed_at is distinct from old.reviewed_at
        or new.review_note is distinct from old.review_note then
        raise exception 'Admins cannot change booking details';
      end if;
      new.cancelled_at := now();
      new.cancel_requested := false;
      new.cancel_requested_at := null;
      return new;
    end if;

    -- C2: decline a cancellation request — status stays, request cleared.
    if old.cancel_requested
      and new.status = old.status
      and new.cancel_requested = false then
      if old.status not in ('pending', 'approved') then
        raise exception 'Only pending or approved bookings can be reviewed';
      end if;
      if new.room_id is distinct from old.room_id
        or new.user_id is distinct from old.user_id
        or new.purpose is distinct from old.purpose
        or new.start_at is distinct from old.start_at
        or new.end_at is distinct from old.end_at
        or new.reviewed_by is distinct from old.reviewed_by
        or new.reviewed_at is distinct from old.reviewed_at
        or new.review_note is distinct from old.review_note
        or new.cancelled_at is distinct from old.cancelled_at then
        raise exception 'Admins cannot change booking details';
      end if;
      new.cancel_requested_at := null;
      return new;
    end if;

    -- C3: review a pending request — approve or reject (existing rule).
    -- A moot cancellation request on the row is cleared.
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
    new.cancel_requested := false;
    new.cancel_requested_at := null;
    return new;
  else
    -- S1: instant cancel — only from pending. Cancelling an approved
    -- booking directly is rejected; the student must request it.
    if new.status = 'cancelled' then
      if old.status <> 'pending' then
        raise exception 'Approved bookings can only be cancelled with admin approval. Please send a cancellation request.';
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
      new.cancel_requested := false;
      new.cancel_requested_at := null;
      return new;
    end if;

    -- S2: request cancellation of a pending or approved booking. The
    -- trigger stamps when the request was made; the status does not
    -- change, so the room stays blocked until the admin decides.
    if new.cancel_requested and not old.cancel_requested then
      if old.status not in ('pending', 'approved') then
        raise exception 'Only pending or approved bookings can be cancelled';
      end if;
      if new.status is distinct from old.status
        or new.room_id is distinct from old.room_id
        or new.user_id is distinct from old.user_id
        or new.purpose is distinct from old.purpose
        or new.start_at is distinct from old.start_at
        or new.end_at is distinct from old.end_at
        or new.reviewed_by is distinct from old.reviewed_by
        or new.reviewed_at is distinct from old.reviewed_at
        or new.review_note is distinct from old.review_note
        or new.cancelled_at is distinct from old.cancelled_at then
        raise exception 'Only a cancellation request is allowed';
      end if;
      new.cancel_requested_at := now();
      return new;
    end if;

    -- S3 (L11): withdraw a cancellation request the student sent
    -- earlier. The status does not change — an approved booking goes
    -- back to plain "Approved" — only the request (and its time) is
    -- cleared. Same nothing-else-may-change checks as S2.
    if old.cancel_requested and not new.cancel_requested then
      if old.status not in ('pending', 'approved') then
        raise exception 'Only pending or approved bookings can be reviewed';
      end if;
      if new.status is distinct from old.status
        or new.room_id is distinct from old.room_id
        or new.user_id is distinct from old.user_id
        or new.purpose is distinct from old.purpose
        or new.start_at is distinct from old.start_at
        or new.end_at is distinct from old.end_at
        or new.reviewed_by is distinct from old.reviewed_by
        or new.reviewed_at is distinct from old.reviewed_at
        or new.review_note is distinct from old.review_note
        or new.cancelled_at is distinct from old.cancelled_at then
        raise exception 'Only withdrawing the cancellation request is allowed';
      end if;
      new.cancel_requested_at := null;
      return new;
    end if;

    raise exception 'This update is not allowed';
  end if;
end;
$$;

-- The update trigger itself is unchanged (created in 001_init.sql) and
-- keeps working because the function name and signature are unchanged.

-- (L11, RLS) Students may withdraw a cancellation request on their own
-- pending/approved booking. The trigger (S3) is the real gate — this
-- policy only opens the RLS door for requested rows, mirroring the
-- existing request policy in the other direction. Without it the
-- withdraw would match 0 rows even though the trigger allows it.
drop policy if exists "Bookings: update own to withdraw cancellation" on public.bookings;
create policy "Bookings: update own to withdraw cancellation" on public.bookings
  for update
  using (user_id = auth.uid() and status in ('pending', 'approved') and cancel_requested = true)
  with check (user_id = auth.uid() and status in ('pending', 'approved') and cancel_requested = false);
