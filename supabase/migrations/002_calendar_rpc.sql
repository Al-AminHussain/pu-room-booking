-- Smart Availability Calendar — busy ranges for one Dhaka calendar day.
-- Apply in the Supabase Dashboard: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run: the function is created OR REPLACE, grants are idempotent.
--
-- Why a function: students can only read their own booking rows through
-- RLS, so the calendar cannot read other users' bookings directly. This
-- function runs with the definer's rights and returns ONLY start/end
-- times (no user ids, no purposes, no other columns), so no booking
-- details ever leak.
--
-- The overlap test mirrors the bookings_no_overlap exclusion constraint
-- exactly: status pending/approved only, half-open intervals, Dhaka day
-- boundaries. Adjacent bookings (one ends 12:00, the next starts 12:00)
-- do not conflict. The function is advisory display only — the exclusion
-- constraint still makes the final decision at submission time.

create or replace function public.room_day_busy(p_room_id uuid, p_day date)
returns table (start_at timestamptz, end_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select b.start_at, b.end_at
  from public.bookings b
  where b.room_id = p_room_id
    and b.status in ('pending', 'approved')
    and b.start_at < ((p_day + 1)::timestamp at time zone 'Asia/Dhaka')
    and b.end_at > (p_day::timestamp at time zone 'Asia/Dhaka')
  order by b.start_at;
$$;

-- Availability is public (the calendar shows logged out too), so both
-- roles may call it. No table access is granted by this — the function
-- itself is the only thing exposed.
revoke execute on function public.room_day_busy(uuid, date) from public;
grant execute on function public.room_day_busy(uuid, date) to anon, authenticated;
