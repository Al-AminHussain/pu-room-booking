-- Cancellation requests (2026-11-30): cancelling an APPROVED booking now
-- needs admin approval. A student sends a cancellation request
-- (cancel_requested); the admin approves (status -> cancelled) or declines
-- (request cleared, booking stays approved). Cancelling a PENDING booking
-- stays instant. A booking with cancel_requested=true keeps status
-- 'approved', so it still blocks the room (exclusion constraint) and still
-- shows as Booked in the availability calendar until the admin approves.
-- Apply in the Supabase Dashboard: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run: columns/index/policies are guarded, the trigger
-- function is CREATE OR REPLACE.

alter table public.bookings
  add column if not exists cancel_requested boolean not null default false,
  add column if not exists cancel_requested_at timestamptz;

create index if not exists bookings_cancel_requested_idx
  on public.bookings (cancel_requested) where cancel_requested;

-- Replace the update trigger (created in 001_init.sql) with the
-- cancellation-aware version. The trigger itself is unchanged and keeps
-- working because the function name and signature are unchanged.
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

    raise exception 'This update is not allowed';
  end if;
end;
$$;

-- Tighten the student self-cancel policy: direct cancel is now
-- pending-only (approved cancellations go through a request).
drop policy if exists "Bookings: update own to cancel" on public.bookings;
create policy "Bookings: update own to cancel" on public.bookings
  for update
  using (user_id = auth.uid() and status = 'pending')
  with check (user_id = auth.uid() and status = 'cancelled');

-- Students may request cancellation of their own pending/approved booking.
drop policy if exists "Bookings: update own to request cancellation" on public.bookings;
create policy "Bookings: update own to request cancellation" on public.bookings
  for update
  using (user_id = auth.uid() and status in ('pending', 'approved') and cancel_requested = false)
  with check (user_id = auth.uid() and status in ('pending', 'approved') and cancel_requested = true);

-- Admins decide cancellation requests (approve -> cancelled, decline ->
-- request cleared, status unchanged). The trigger enforces which of the
-- two it is; RLS only opens the door for requested rows.
drop policy if exists "Bookings: admin cancellation decision" on public.bookings;
create policy "Bookings: admin cancellation decision" on public.bookings
  for update
  using (public.is_admin() and cancel_requested = true and status in ('pending', 'approved'))
  with check (public.is_admin() and status in ('pending', 'approved', 'cancelled') and cancel_requested = false);
