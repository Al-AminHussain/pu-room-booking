import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../lib/auth'
import { fetchMyBookings, type MyBooking } from '../lib/bookings'
import { fmtDate, fmtTime } from '../lib/format'
import { StatusBadge } from '../components/StatusBadge'

export function Dashboard() {
  const { user, profile } = useAuth()
  const [bookings, setBookings] = useState<MyBooking[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    let alive = true
    fetchMyBookings(user.id)
      .then((list) => {
        if (!alive) return
        const now = new Date()
        const upcoming = list
          .filter(
            (b) =>
              (b.status === 'pending' || b.status === 'approved') &&
              new Date(b.start_at) >= now,
          )
          .sort((a, b) => +new Date(a.start_at) - +new Date(b.start_at))
          .slice(0, 3)
        setBookings(upcoming)
      })
      .catch((err: unknown) => {
        if (alive) setError(err instanceof Error ? err.message : 'Could not load bookings.')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [user])

  return (
    <div className="page container">
      <h1>Welcome, {profile?.full_name ?? 'student'}</h1>
      <p style={{ color: 'var(--muted)' }}>
        Signed in as {user?.email} · Role:{' '}
        <span className="badge badge-role">{profile?.role ?? 'student'}</span>
      </p>

      <div className="card" style={{ marginBottom: 16 }}>
        <h2>Upcoming bookings</h2>
        {loading && <p className="loading">Loading…</p>}
        {error && (
          <div className="alert alert-error" role="alert">{error}</div>
        )}
        {!loading && !error && bookings.length === 0 && (
          <p>
            No upcoming bookings. <Link to="/rooms">Browse rooms</Link> to make
            your first request.
          </p>
        )}
        {!loading &&
          bookings.map((b) => (
            <div key={b.id} className="booked-slot">
              <span>
                <strong>{b.rooms?.room_name ?? 'Room'}</strong> — {fmtDate(b.start_at)},{' '}
                {fmtTime(b.start_at)} – {fmtTime(b.end_at)}
              </span>
              <StatusBadge status={b.status} />
            </div>
          ))}
        <p style={{ marginTop: 12 }}>
          <Link to="/my-bookings" className="btn btn-outline btn-sm">View all My Bookings</Link>{' '}
          {profile?.role !== 'admin' && (
            <Link to="/rooms" className="btn btn-primary btn-sm">Book a room</Link>
          )}
        </p>
      </div>

      <div className="card">
        <h2>Your account</h2>
        <dl className="kv">
          <dt>Full name</dt>
          <dd>{profile?.full_name ?? '—'}</dd>
          <dt>Email</dt>
          <dd>{user?.email ?? '—'}</dd>
          <dt>Student ID</dt>
          <dd>{profile?.student_id ?? 'Not set'}</dd>
          <dt>Role</dt>
          <dd>{profile?.role ?? 'student'}</dd>
        </dl>
      </div>
    </div>
  )
}
