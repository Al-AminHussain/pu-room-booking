# Seed data — order of operations

Apply in the Supabase Dashboard (SQL Editor), in this order:

1. `supabase/migrations/001_init.sql` — schema, constraints, RLS, triggers.
2. Create the three demo Auth accounts in the Dashboard:
   Authentication → Users → Add user, with email confirmation OFF for these
   demo accounts (Authentication → Providers → Email → Confirm email OFF),
   or create them with "Auto Confirm User" checked.
   - `admin@pu-demo.local` — admin
   - `student1@pu-demo.local` — student
   - `student2@pu-demo.local` — student
   Use strong temporary demo passwords. Do not share them publicly until the
   user approves the judge-facing credentials for the final README.
3. Link each Auth user to a profile row (SQL Editor):
   ```sql
   insert into public.profiles (id, full_name, role)
   select id, 'Demo Admin', 'admin' from auth.users where email = 'admin@pu-demo.local';
   insert into public.profiles (id, full_name, role)
   select id, 'Demo Student One', 'student' from auth.users where email = 'student1@pu-demo.local';
   insert into public.profiles (id, full_name, role)
   select id, 'Demo Student Two', 'student' from auth.users where email = 'student2@pu-demo.local';
   ```
   The admin profile MUST be inserted with role 'admin' directly in SQL —
   the app never allows self-promotion (the insert policy only allows
   role = 'student', and a trigger blocks role changes through the app).
4. `supabase/seed/001_rooms.sql` — 10 demo rooms. Verify count = 10.
5. `supabase/seed/002_bookings.sql` — 15 demo bookings. It fails loudly if
   any of the three accounts is missing. Verify count = 15.

All room records are labelled DEMO and unverified until the user supplies
real room inventory.
