-- Disposable email block (2026-11-30): reject signups from known temporary
-- email providers at the database level. The client-side blocklist in
-- src/lib/disposableEmail.ts gives instant feedback, but a raw API signup
-- bypasses it -- this BEFORE INSERT trigger on auth.users is the real
-- enforcement. Safe to re-run: the table is created if missing, the seed
-- insert is ON CONFLICT DO NOTHING, and the trigger and function are
-- dropped first. The 007 profile trigger and the 008 signup cap are both
-- AFTER INSERT and untouched: a rejected signup never reaches them.
-- The two domains the owner was able to register with (linuzer.com,
-- gotypes.com) are included in the seed below.

create table if not exists public.disposable_domains (
  domain text primary key
);

insert into public.disposable_domains (domain) values
  ('0-mail.com'),
  ('10mail.org'),
  ('10minutemail.co'),
  ('10minutemail.com'),
  ('10minutemail.de'),
  ('10minutemail.info'),
  ('10minutemail.net'),
  ('10minutemail.org'),
  ('20minutemail.com'),
  ('20minutemail.net'),
  ('20minutemail.org'),
  ('33mail.com'),
  ('33mail.net'),
  ('33mail.org'),
  ('anonbox.com'),
  ('anonbox.net'),
  ('anonbox.org'),
  ('burnermail.com'),
  ('burnermail.io'),
  ('burnermail.net'),
  ('deadaddress.com'),
  ('deadaddress.net'),
  ('deadaddress.org'),
  ('disposableemail.com'),
  ('disposableemailaddresses.com'),
  ('disposablemail.com'),
  ('disposemail.com'),
  ('dispostable.com'),
  ('dispostable.net'),
  ('dispostable.org'),
  ('emailfake.com'),
  ('emailfake.net'),
  ('emailfake.org'),
  ('emailondeck.com'),
  ('emailondeck.net'),
  ('emailondeck.org'),
  ('emailtemporanea.com'),
  ('emailtemporanea.net'),
  ('emailtemporario.com.br'),
  ('fake-email.com'),
  ('fakeemail.com'),
  ('fakeemail.net'),
  ('fakeemail.org'),
  ('fakeinbox.com'),
  ('fakeinbox.net'),
  ('fakeinbox.org'),
  ('fakemail.com'),
  ('fakemail.io'),
  ('fakemail.net'),
  ('fakemail.org'),
  ('filzmail.com'),
  ('filzmail.net'),
  ('filzmail.org'),
  ('getairmail.com'),
  ('getairmail.net'),
  ('getairmail.org'),
  ('getnada.com'),
  ('getnada.net'),
  ('getnada.org'),
  ('gotypes.com'),
  ('guerrillamail.biz'),
  ('guerrillamail.co'),
  ('guerrillamail.com'),
  ('guerrillamail.de'),
  ('guerrillamail.info'),
  ('guerrillamail.net'),
  ('guerrillamail.org'),
  ('guerrillamail.us'),
  ('guerrillamailblock.com'),
  ('inboxkitten.com'),
  ('inboxkitten.net'),
  ('inboxkitten.org'),
  ('incognitomail.com'),
  ('incognitomail.net'),
  ('incognitomail.org'),
  ('jetable.co'),
  ('jetable.com'),
  ('jetable.fr'),
  ('jetable.net'),
  ('jetable.org'),
  ('linuzer.com'),
  ('mail-temporaire.fr'),
  ('mail-trash.net'),
  ('mail2trash.com'),
  ('mail2trash.net'),
  ('mail2trash.org'),
  ('mail7.io'),
  ('mail7.net'),
  ('mail7.org'),
  ('mailcatch.com'),
  ('maildrop.cc'),
  ('mailforspam.com'),
  ('mailforspam.net'),
  ('mailforspam.org'),
  ('mailinator.co'),
  ('mailinator.com'),
  ('mailinator.info'),
  ('mailinator.me'),
  ('mailinator.net'),
  ('mailinator.org'),
  ('mailinator.us'),
  ('mailjunk.com'),
  ('mailjunk.net'),
  ('mailjunk.org'),
  ('mailna.me'),
  ('mailnesia.com'),
  ('mailnull.com'),
  ('mailnull.net'),
  ('mailnull.org'),
  ('mailsac.com'),
  ('mailsac.net'),
  ('mailsac.org'),
  ('mailtemp.net'),
  ('mintemail.com'),
  ('mintemail.net'),
  ('mintemail.org'),
  ('moakt.com'),
  ('moakt.net'),
  ('moakt.org'),
  ('mohmal.com'),
  ('mohmal.net'),
  ('mohmal.org'),
  ('mytemp.email'),
  ('mytrashmail.com'),
  ('mytrashmail.net'),
  ('mytrashmail.org'),
  ('nada.email'),
  ('notmail.com'),
  ('notmail.net'),
  ('notmail.org'),
  ('pookmail.com'),
  ('pookmail.net'),
  ('pookmail.org'),
  ('sharklasers.com'),
  ('shm.com'),
  ('spam4.me'),
  ('spambox.com'),
  ('spambox.net'),
  ('spambox.org'),
  ('spambox.us'),
  ('spamfree24.com'),
  ('spamfree24.de'),
  ('spamfree24.net'),
  ('spamfree24.org'),
  ('spamgourmet.com'),
  ('spamgourmet.net'),
  ('spamgourmet.org'),
  ('superrito.com'),
  ('superrito.net'),
  ('superrito.org'),
  ('temp-mail.co'),
  ('temp-mail.co.uk'),
  ('temp-mail.com'),
  ('temp-mail.de'),
  ('temp-mail.io'),
  ('temp-mail.net'),
  ('temp-mail.org'),
  ('temp-mail.us'),
  ('tempail.com'),
  ('tempail.net'),
  ('tempail.org'),
  ('tempemail.co'),
  ('tempemail.com'),
  ('tempemail.io'),
  ('tempemail.net'),
  ('tempemail.org'),
  ('tempinbox.co.uk'),
  ('tempinbox.com'),
  ('tempinbox.net'),
  ('tempinbox.org'),
  ('tempmail.co'),
  ('tempmail.com'),
  ('tempmail.de'),
  ('tempmail.info'),
  ('tempmail.net'),
  ('tempmail.org'),
  ('tempmail.us'),
  ('tempmail24.com'),
  ('tempmailaddress.com'),
  ('tempmailbox.com'),
  ('tempmailo.com'),
  ('tempmails.com'),
  ('temporary-mail.net'),
  ('temporaryemail.net'),
  ('temporarymail.com'),
  ('temporarymail.net'),
  ('temporarymail.org'),
  ('throwaway.email'),
  ('throwawayemail.com'),
  ('throwawaymail.com'),
  ('throwawaymail.net'),
  ('throwawaymail.org'),
  ('tmails.net'),
  ('tmpmail.net'),
  ('tmpmail.org'),
  ('trash-mail.com'),
  ('trashmail.co'),
  ('trashmail.co.uk'),
  ('trashmail.com'),
  ('trashmail.de'),
  ('trashmail.io'),
  ('trashmail.me'),
  ('trashmail.net'),
  ('trashmail.org'),
  ('trashmail.us'),
  ('trashmail.ws'),
  ('wegwerfmail.com'),
  ('wegwerfmail.de'),
  ('wegwerfmail.info'),
  ('wegwerfmail.net'),
  ('wegwerfmail.org'),
  ('yopmail.co'),
  ('yopmail.com'),
  ('yopmail.fr'),
  ('yopmail.me'),
  ('yopmail.net'),
  ('yopmail.org')
on conflict (domain) do nothing;

drop trigger if exists block_disposable_email on auth.users;
drop function if exists public.block_disposable_email();

create function public.block_disposable_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  email_domain text;
  parts text[];
  suffix text;
begin
  if new.email is null then
    return new;
  end if;
  email_domain := lower(split_part(new.email, '@', 2));
  if email_domain = '' then
    return new;
  end if;
  parts := string_to_array(email_domain, '.');
  -- Check the full domain, then each parent suffix -- but never the bare TLD.
  for i in 1 .. array_length(parts, 1) - 1 loop
    suffix := array_to_string(parts[i:array_length(parts, 1)], '.');
    if exists (select 1 from public.disposable_domains where domain = suffix) then
      raise exception 'Temporary email addresses are not allowed.';
    end if;
  end loop;
  return new;
end;
$$;

create trigger block_disposable_email
  before insert on auth.users
  for each row execute function public.block_disposable_email();
