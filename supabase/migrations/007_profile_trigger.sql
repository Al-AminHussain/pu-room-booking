-- Profile creation trigger (2026-11-30): Supabase Auth confirms email before
-- a session is issued, so the client never gets a chance to insert the
-- profiles row for a new account. Create the profile in the database itself
-- with a trigger on auth.users, and backfill any accounts created before it.
-- Safe to re-run: the trigger is dropped first, the function is
-- CREATE OR REPLACE, and the backfill only inserts missing profiles.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', 'Student'),
    'student'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill: create profiles for accounts that registered before this trigger
-- existed (for example a Gmail account whose profile was missing). Existing
-- profiles — including the admin's — are untouched (ON CONFLICT DO NOTHING).
insert into public.profiles (id, full_name, role)
select
  u.id,
  coalesce(u.raw_user_meta_data->>'full_name', 'Student'),
  'student'
from auth.users u
left join public.profiles p on p.id = u.id
where p.id is null
on conflict (id) do nothing;
