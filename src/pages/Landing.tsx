import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { fetchRooms } from '../lib/bookings'
import type { Room } from '../lib/types'
import { RoomCard } from '../components/RoomCard'

export function Landing() {
  const [rooms, setRooms] = useState<Room[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    fetchRooms()
      .then((list) => {
        if (alive) setRooms(list.slice(0, 3))
      })
      .catch((err: unknown) => {
        if (alive) setError(err instanceof Error ? err.message : 'Could not load rooms.')
      })
    return () => {
      alive = false
    }
  }, [])

  return (
    <>
      <section className="hero">
        <div className="container">
          <span className="logo-chip">
            <img src="/images/pu-logo-white.png" alt="University" />
          </span>
          <h1>Book a room at University</h1>
          <p>
            Browse classrooms, labs and seminar rooms at Dhaka,
            check a date and time, and send a booking request. An administrator
            reviews every request.
          </p>
          <div className="hero-actions">
            <Link to="/rooms" className="btn btn-primary">Browse rooms</Link>
            <Link to="/register" className="btn btn-outline">Register as a student</Link>
          </div>
        </div>
      </section>

      <div className="page container">
        <h2>How it works</h2>
        <div className="grid steps-grid" style={{ marginBottom: 32 }}>
          <div className="card">
            <h3>1. Find a room</h3>
            <p>Browse classrooms, labs and seminar rooms and check the time slots for your date.</p>
          </div>
          <div className="card">
            <h3>2. Request it</h3>
            <p>Pick a date, start and end time, and tell us the purpose. The database blocks overlapping requests.</p>
          </div>
          <div className="card">
            <h3>3. Get approval</h3>
            <p>An administrator approves or rejects the request. Track the status in My Bookings and cancel if plans change.</p>
          </div>
        </div>

        <h2>Featured rooms</h2>
        {error ? (
          <div className="alert alert-error" role="alert">{error}</div>
        ) : rooms.length === 0 ? (
          <p className="loading">Loading rooms…</p>
        ) : (
          <div className="grid rooms-grid">
            {rooms.map((room) => (
              <RoomCard key={room.id} room={room} />
            ))}
          </div>
        )}
        <p style={{ marginTop: 16 }}>
          <Link to="/rooms">See all rooms →</Link>
        </p>
        <p className="meta" style={{ color: 'var(--muted)', fontSize: 14 }}>
          Room inventory shown here is demo data until the university confirms
          real room names and facilities.
        </p>
      </div>
    </>
  )
}
