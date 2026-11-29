import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { fetchRooms } from '../lib/bookings'
import type { Room } from '../lib/types'
import { RoomCard } from '../components/RoomCard'
import { HERO_IMAGE } from '../lib/rooms'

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
        <div className="container hero-inner">
          <div>
            <h1>Book a room with Roompilot</h1>
            <p>
              Browse classrooms, labs and seminar rooms, check a date and
              time, and send a booking request. An administrator reviews every
              request.
            </p>
            <div className="hero-actions">
              <Link to="/rooms" className="btn btn-light">Browse rooms</Link>
              <Link to="/register" className="btn btn-outline-light">Register as a student</Link>
            </div>
          </div>
          <div className="hero-photo-wrap">
            <div className="hero-photo hero-photo-back hero-photo-back-a" aria-hidden="true">
              <img
                src="/images/rooms/seminar-a.jpg"
                alt=""
                width={1920}
                height={1280}
                loading="lazy"
                decoding="async"
              />
            </div>
            <div className="hero-photo hero-photo-back hero-photo-back-b" aria-hidden="true">
              <img
                src="/images/rooms/computer-lab-1.jpg"
                alt=""
                width={1920}
                height={1280}
                loading="lazy"
                decoding="async"
              />
            </div>
            <div className="hero-photo">
              <img
                src={HERO_IMAGE}
                alt="Bright modern university atrium with a grand staircase"
                width={2240}
                height={1120}
                loading="eager"
                fetchPriority="high"
              />
            </div>
          </div>
        </div>
      </section>

      <div className="page container">
        <section className="section reveal" aria-labelledby="how-heading">
          <div className="section-head">
            <h2 id="how-heading">How it works</h2>
          </div>
          <div className="grid steps-grid">
            <div className="card reveal">
              <h3>1. Find a room</h3>
              <p>Browse classrooms, labs and seminar rooms and check the time slots for your date.</p>
            </div>
            <div className="card reveal">
              <h3>2. Request it</h3>
              <p>Pick a date, start and end time, and tell us the purpose. The database blocks overlapping requests.</p>
            </div>
            <div className="card reveal">
              <h3>3. Get approval</h3>
              <p>An administrator approves or rejects the request. Track the status in My Bookings and cancel if plans change.</p>
            </div>
          </div>
        </section>

        <section className="section reveal" aria-labelledby="featured-heading">
          <div className="section-head">
            <h2 id="featured-heading">Featured rooms</h2>
          </div>
          {error ? (
            <div className="alert alert-error" role="alert">{error}</div>
          ) : rooms.length === 0 ? (
            <p className="loading">Loading rooms…</p>
          ) : (
            <div className="grid rooms-grid">
              {rooms.map((room) => (
                <RoomCard key={room.id} room={room} eager />
              ))}
            </div>
          )}
          <p style={{ marginTop: 16 }}>
            <Link to="/rooms" className="btn btn-outline">See all rooms</Link>
          </p>
        </section>

        <section className="section reveal" aria-labelledby="good-to-know-heading">
          <div className="section-head">
            <h2 id="good-to-know-heading">Good to know</h2>
          </div>
          <div className="grid steps-grid">
            <div className="card reveal">
              <h3>Every request is reviewed</h3>
              <p>An administrator checks each request before it is confirmed, so a room is never promised to two people at once.</p>
            </div>
            <div className="card reveal">
              <h3>No double-bookings</h3>
              <p>The database blocks any request that overlaps an existing one for the same room, even if two people ask at the same time.</p>
            </div>
            <div className="card reveal">
              <h3>Cancel anytime</h3>
              <p>Plans change? Cancel from My Bookings and the time slot frees up for someone else.</p>
            </div>
          </div>
        </section>
      </div>
    </>
  )
}
