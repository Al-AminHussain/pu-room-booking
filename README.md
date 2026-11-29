# University Room Booking System

A student-built hackathon prototype for University, -2,
Dhaka. Students browse university rooms and submit booking requests;
administrators review requests and approve or reject them. Overlapping
bookings for the same room are prevented by the database.

> **Student-built hackathon prototype. This is not an official University
> University service.**

## Tech stack

- Frontend: Vite + React 19 + TypeScript
- Backend: Supabase — PostgreSQL, Supabase Auth (JWT sessions, password
  hashing handled by Supabase Auth), Row Level Security
- Overlap protection: PostgreSQL exclusion constraint on half-open
  `tstzrange(start_at, end_at)` for `pending` / `approved` bookings

## Features (core scope)

- Student registration and login (Supabase Auth)
- Browse rooms from Supabase (classroom, lab, seminar room)
- Date/time availability check and booking request (room, date, start, end,
  purpose)
- Server/database-side conflict error when the room is already requested or
  approved for an overlapping time
- My Bookings with status and cancellation (own bookings only)
- Admin login, request review, approve / reject with note
- Role-based access control enforced by RLS policies and database triggers,
  not just by hiding buttons

Out of scope for this build (until the user approves an extra scope): smart
availability calendar, room recommendations, analytics dashboard, QR
check-in, waitlist, recurring bookings.

## Local setup

```bash
npm install
cp .env.example .env.local
# fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local
npm run dev
```

Open http://localhost:5173. Build with `npm run build`.

## Supabase setup

1. Create a Supabase account and project at https://supabase.com/
   (project name suggestion: `pu-room-booking-hackathon`). Keep the database
   password private; never paste it into chat.
2. In the Supabase Dashboard SQL Editor, apply in order:
   - `supabase/migrations/001_init.sql` — schema, constraints, RLS, triggers
   - `supabase/seed/001_rooms.sql` — 10 demo rooms
   - `supabase/seed/002_bookings.sql` — 15 demo bookings (after the demo
     accounts below exist)
   See `supabase/seed/README.md` for the exact account-creation order.
3. In Authentication settings, turn off email confirmation for sign-ups so
   demo accounts can log in immediately.
4. Copy the Project URL and the publishable (or legacy anon) key from
   Project Settings → API into `.env.local`. Never put a `service_role` or
   secret key in browser code, `.env.local`, or Git.

## Demo data

All seeded rooms are labelled `DEMO` (`is_demo = true`). Room names,
capacities and equipment are test data, not verified University
inventory. Building and floor are left empty until verified values are
supplied.

## Testing

See the acceptance checklist in the project pack
(`phase-05-review/10_testing_and_acceptance.md` in the spec pack) and
`SKILL_USAGE_REPORT.md` for the skill-based security and visual reviews.
Run tests against the local app and the development Supabase project only.

## Known limitations

- Demo room inventory is unverified (see above).
- No payments, email/SMS notifications, or password-reset flow in core scope.
- Single Supabase project; no automated backups (export from the dashboard).
- No public hosting yet — hosting is the final stage, only with the user's
  explicit approval.
