-- Room guards + optional room photos.
-- Apply in the Supabase Dashboard: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run: the index is IF NOT EXISTS, the column is IF NOT
-- EXISTS, the bucket insert is ON CONFLICT DO NOTHING, the policy is
-- dropped first.
--
-- NOT yet applied. Until it is, the app still works: room creation and
-- editing work exactly as before, and the photo step fails soft — the
-- room is saved and the admin sees a warning that the image could not
-- be uploaded. The duplicate-name index and the image column/bucket
-- only take effect once this runs.
--
-- (1) Backstop against duplicate room names (case-insensitive,
-- trimmed). The app already checks this client-side before inserting;
-- this index is the server-side guarantee. The live room names are all
-- distinct, so creating this index succeeds on the current database.
create unique index if not exists rooms_name_lower_idx
  on public.rooms (lower(btrim(room_name)));

-- (2) Optional photo URL for a room. Null means "use the usual bundled
-- room photo", as before.
alter table public.rooms add column if not exists image_url text;

-- (3) Public bucket for room photos. Public read comes from the bucket
-- being public — anyone viewing a room sees its photo without signing in.
insert into storage.buckets (id, name, public)
values ('room-images', 'room-images', true)
on conflict (id) do nothing;

-- (4) Only admins may upload room photos into this bucket. Uploads go
-- to rooms/<room-id>/<timestamp>-<filename>; the admin check reuses
-- the same public.is_admin() function as the rooms table policies.
drop policy if exists "Room images: admin upload" on storage.objects;
create policy "Room images: admin upload" on storage.objects
  for insert
  with check (
    bucket_id = 'room-images'
    and public.is_admin()
  );

-- (5) Let signed-in users see the bucket list (storage.buckets has RLS
-- with no SELECT policy by default, so without this the Storage API
-- reports "Bucket not found" even though the bucket exists — found
-- 2026-11-30 while testing uploads). Authenticated only; anon users
-- never need to list buckets (public photo URLs work without it).
create policy "Room images: list buckets" on storage.buckets
  for select to authenticated using (true);

-- NOTE (2026-11-30): uploads must use upsert:false. upsert:true makes
-- the storage server run INSERT ... ON CONFLICT DO UPDATE, which needs
-- an UPDATE policy on storage.objects as well — there is none by design,
-- so upsert uploads fail with a misleading "row-level security policy"
-- error even for admins. The app (src/lib/bookings.ts) already uploads
-- with upsert:false and unique timestamped paths, so conflicts cannot
-- happen in practice.
