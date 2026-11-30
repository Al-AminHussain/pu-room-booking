-- Signup rate cap (2026-11-30): block mass account creation. If more than
-- 30 accounts were created in the last 60 minutes, the insert is rejected
-- and the whole signup is rolled back. The cap check runs BEFORE profile
-- creation: PostgreSQL fires same-event triggers alphabetically, and
-- limit_signup_rate sorts before on_auth_user_created (007), so a rejected
-- signup never reaches the profile trigger. Safe to re-run: the trigger and
-- the function are dropped first.

drop trigger if exists limit_signup_rate on auth.users;
drop function if exists public.limit_signup_rate();

create function public.limit_signup_rate()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recent_count integer;
begin
  -- The new row is already visible here (AFTER INSERT), so a count above
  -- 30 means this is the 31st account inside the window: block it.
  select count(*) into recent_count
  from auth.users
  where created_at >= now() - interval '60 minutes';
  if recent_count > 30 then
    raise exception 'Too many accounts created recently. Please try again later.';
  end if;
  return new;
end;
$$;

create trigger limit_signup_rate
  after insert on auth.users
  for each row execute function public.limit_signup_rate();
