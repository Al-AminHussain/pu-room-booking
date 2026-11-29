-- Admin Room Management — admins may add rooms and edit them.
-- Apply in the Supabase Dashboard: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run: policies are dropped first, grants are idempotent.
--
-- Admins may insert rooms and update them (including deactivating a room
-- via is_active). No DELETE grant, no DELETE policy: rooms are never
-- deleted, only deactivated. Deactivating a room deletes no booking
-- records — existing bookings on it stay exactly as they are.
--
-- No trigger change is needed here: the existing bookings_enforce_insert
-- trigger in 001_init.sql already rejects a booking insert for a room
-- with is_active = false ("Room is not available for booking"), so the
-- server enforces the rule even if a client skips the check.

grant insert, update on public.rooms to authenticated;

drop policy if exists "Rooms: admin insert" on public.rooms;
create policy "Rooms: admin insert" on public.rooms
  for insert with check (public.is_admin());

drop policy if exists "Rooms: admin update" on public.rooms;
create policy "Rooms: admin update" on public.rooms
  for update using (public.is_admin()) with check (public.is_admin());
