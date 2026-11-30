-- Cancellation requests for every booking (2026-12-01): students can no
-- longer cancel directly at all. Cancelling a PENDING booking used to be
-- instant; now it sends a cancellation request to the admin, exactly like
-- an approved booking. The admin approves (status -> cancelled) or
-- declines (request cleared, booking stays pending/approved) in the
-- "Cancellation requests" tab.
-- Apply in the Supabase Dashboard: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run: the function is CREATE OR REPLACE and the update trigger
-- itself (created in 001_init.sql) is unchanged. No data is changed:
-- existing rows are untouched by this statement.
-- NOTE: the RLS policy "Bookings: update own to cancel" is intentionally
-- left in place. It lets a direct-cancel attempt reach this trigger, so
-- the student gets the clear error below instead of a silent 0-row update.

-- Only S1 changes relative to migration 009: a student direct cancel is
-- now rejected for every status (before, pending bookings could cancel
-- instantly). Everything else in this function is unchanged — in
-- particular, S2 still accepts a cancellation request on a pending or
-- approved booking, and the admin branch (C1/C2/C3) is untouched.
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
    -- S1: students never cancel directly — pending or approved. Every
    -- cancellation goes through a request (S2) for admin approval.
    if new.status = 'cancelled' then
      raise exception 'Bookings can only be cancelled with admin approval. Please send a cancellation request.';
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
