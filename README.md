<p align="center">
  <img src="public/logo.png" alt="Roompilot" width="160">
</p>

# Roompilot

**Book a university room in minutes — no double-bookings, no waiting in line.**

Roompilot is a room booking system for any university. Students find a room, check when it is free, and send a booking request. Admins review the requests and approve or reject them.

![Roompilot landing page](public/images/hero.jpg)

Live demo: https://roompilot-app.vercel.app/

> Student-built hackathon prototype. This is not an official university service.

## How it works

1. **Browse rooms** — classrooms, labs and seminar rooms, with photos, capacity and equipment. Search by room name or code.
2. **Check availability** — pick a date and see the day's availability grid. Free hours are open, booked hours are marked. Tap a free hour and the booking form fills itself in.
3. **Send a request** — choose a time and write the purpose. If the room is already requested or approved for that time, the request is blocked with a clear message — the same room can never be double-booked.
4. **Admin reviews** — an admin approves or rejects the request, with a note.
5. **Manage your bookings** — see every request in My Bookings, search through them, and cancel a pending request instantly. Cancelling an approved booking sends a cancellation request to an admin for approval. You can also withdraw a cancellation request if plans change.
6. **Manage your account** — see your profile (name, email, role and student ID). Registration needs no email confirmation — create an account and start booking right away. If you forget your password, reset it by email from the login page.

## What students can do

- Browse rooms with photos, capacity and equipment
- Search rooms by name or code
- Pick a date and see the day's availability grid — tap a free hour to fill the booking form
- Send a booking request with a purpose
- See all their bookings in My Bookings, with the current status, and search through them by room, purpose or status
- Cancel a pending booking instantly, or send a cancellation request for an approved booking — an admin approves or declines it — and withdraw a cancellation request if plans change
- Get a clear message when a time is already taken — overlapping requests are blocked, so a room is never double-booked. If you already have a request for the same room and time, the page warns you before you submit
- See your profile — name, email, role and student ID

## What admins can do

- See every booking request in one place, with who asked for it and when — requests waiting for a decision sit at the top
- Search requests by room, student or purpose, and filter by status
- Approve or reject a request, with a note
- Decide cancellation requests — approve to free the room, or decline to keep the booking
- Manage rooms — add a room with an optional photo, edit its details, or deactivate a room so it stops accepting new bookings. Existing bookings are never affected, and a room with the same code or name cannot be added twice
- Search rooms in the Rooms tab, and jump straight to the add-room form

## Privacy and security

- Every student only sees their own bookings — nobody can open or change someone else's
- Students cannot open admin pages or approve bookings
- Admins cannot book rooms — booking is for students only
- Only admins can add or edit rooms, or upload room photos
- Roles cannot be changed from inside the app
- An approved booking can only be cancelled with admin approval
- Registration and sign-in are protected by a security check
- Passwords must be at least 8 characters, with a strength meter shown while you type

## Sample data

The rooms in the system are sample records for testing. Room names, capacities and equipment are not verified university inventory.

Built by Team Syntax_Error for Web Fusion 2026.
