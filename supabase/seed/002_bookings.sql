-- Demo bookings — 15 records across rooms, dates, times and statuses.
-- Apply AFTER 001_init.sql and 001_rooms.sql, AND after the three demo
-- Auth accounts exist (see supabase/seed/README.md).
-- The script resolves user UUIDs from auth.users by email and FAILS LOUDLY
-- if any of the three accounts is missing.
-- Times are Asia/Dhaka (+06:00), 2–5 December 2026.
-- Deliberate overlap cases that must NOT conflict:
--   * adjacent bookings (one ends 11:00, next starts 11:00)
--   * a pending booking overlapping a CANCELLED one (Lab 2, Dec 3)
--   * a pending booking overlapping a REJECTED one (Science Lab 1, Dec 4)
-- All pending/approved bookings for the same room are non-overlapping.

do $$
begin
  if not exists (select 1 from auth.users where email = 'admin@pu-demo.local')
    or not exists (select 1 from auth.users where email = 'student1@pu-demo.local')
    or not exists (select 1 from auth.users where email = 'student2@pu-demo.local') then
    raise exception 'Create the three demo Auth accounts first (admin@pu-demo.local, student1@pu-demo.local, student2@pu-demo.local) and link each to a profile row.';
  end if;
end $$;

with
  adm as (select id from auth.users where email = 'admin@pu-demo.local'),
  s1 as (select id from auth.users where email = 'student1@pu-demo.local'),
  s2 as (select id from auth.users where email = 'student2@pu-demo.local')
insert into public.bookings
  (room_id, user_id, purpose, start_at, end_at, status, reviewed_by, reviewed_at, review_note, cancelled_at)
-- NOTE: the VALUES list resolves the time literals as text, and Postgres
-- will not implicitly cast text to timestamptz in this INSERT ... SELECT
-- form (error 42804), so cast explicitly here.
select r.id, u.id, b.purpose, b.start_at::timestamptz, b.end_at::timestamptz, b.status,
       case when b.status in ('approved', 'rejected') then (select id from adm) end,
       case when b.status in ('approved', 'rejected') then now() end,
       b.review_note,
       case when b.status = 'cancelled' then now() end
from (values
  ('DEMO-101', 'student1', 'CSE club weekly meeting',        '2026-12-02 09:00:00+06', '2026-12-02 11:00:00+06', 'approved', null),
  ('DEMO-101', 'student2', 'Study group session',            '2026-12-02 11:00:00+06', '2026-12-02 12:00:00+06', 'pending',  null),
  ('DEMO-102', 'student1', 'Group project discussion',       '2026-12-02 10:00:00+06', '2026-12-02 12:00:00+06', 'pending',  null),
  ('DEMO-LAB-1', 'student2', 'Programming lab practice',     '2026-12-02 09:00:00+06', '2026-12-02 12:00:00+06', 'approved', null),
  ('DEMO-SEM-A', 'student1', 'Seminar practice session',     '2026-12-03 14:00:00+06', '2026-12-03 16:00:00+06', 'approved', null),
  ('DEMO-201', 'student2', 'Robotics workshop',              '2026-12-03 09:00:00+06', '2026-12-03 10:30:00+06', 'pending',  null),
  ('DEMO-201', 'student1', 'Thesis group meeting',           '2026-12-03 10:30:00+06', '2026-12-03 12:00:00+06', 'pending',  null),
  ('DEMO-LAB-2', 'student1', 'Debate club rehearsal',        '2026-12-03 13:00:00+06', '2026-12-03 15:00:00+06', 'cancelled', null),
  ('DEMO-LAB-2', 'student2', 'Coding contest preparation',   '2026-12-03 14:00:00+06', '2026-12-03 16:00:00+06', 'pending',  null),
  ('DEMO-SCI-1', 'student2', 'Science project experiment',   '2026-12-04 09:00:00+06', '2026-12-04 11:00:00+06', 'rejected', 'Lab closed for maintenance that day.'),
  ('DEMO-SCI-1', 'student1', 'Lab report group work',        '2026-12-04 10:00:00+06', '2026-12-04 12:00:00+06', 'pending',  null),
  ('DEMO-SEM-B', 'student2', 'Cultural event rehearsal',     '2026-12-04 15:00:00+06', '2026-12-04 17:00:00+06', 'approved', null),
  ('DEMO-301', 'student1', 'Quiz competition preparation',   '2026-12-05 09:00:00+06', '2026-12-05 10:00:00+06', 'pending',  null),
  ('DEMO-102', 'student1', 'Economics study circle',         '2026-12-05 14:00:00+06', '2026-12-05 16:00:00+06', 'approved', null),
  ('DEMO-202', 'student2', 'English language club meeting', '2026-12-05 10:00:00+06', '2026-12-05 13:00:00+06', 'pending',  null)
) as b(room_code, student, purpose, start_at, end_at, status, review_note)
join public.rooms r on r.room_code = b.room_code
join lateral (
  select case when b.student = 'student1' then (select id from s1)
              else (select id from s2) end as id
) u on true
-- Idempotency: only seed into an empty bookings table. Re-running this file
-- on a table that already has bookings inserts nothing instead of failing
-- on the overlap exclusion constraint.
where not exists (select 1 from public.bookings);

-- Verify: should return 15.
select count(*) as booking_count from public.bookings;
select status, count(*) from public.bookings group by status order by status;
