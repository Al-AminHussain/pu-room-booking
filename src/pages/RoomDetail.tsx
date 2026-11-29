import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useAuth } from '../lib/auth'
import {
  CONFLICT_MESSAGE,
  createBooking,
  fetchDayBookings,
  fetchRoomByRef,
  type DayBooking,
} from '../lib/bookings'
import type { Room } from '../lib/types'
import { fmtDate, fmtTime, todayDhaka } from '../lib/format'
import { StatusBadge } from '../components/StatusBadge'
import { displayRoom, roomImage } from '../lib/rooms'

const TYPE_LABELS: Record<Room['room_type'], string> = {
  classroom: 'Classroom',
  lab: 'Lab',
  seminar_room: 'Seminar room',
}

export function RoomDetail() {
  const { id } = useParams<{ id: string }>()
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const [room, setRoom] = useState<Room | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [date, setDate] = useState('')
  const [start, setStart] = useState('09:00')
  const [end, setEnd] = useState('11:00')
  const [purpose, setPurpose] = useState('')
  const [dayBookings, setDayBookings] = useState<DayBooking[]>([])
  const [dayLoading, setDayLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    if (!id) return
    let alive = true
    fetchRoomByRef(id)
      .then((r) => {
        if (alive) setRoom(r)
      })
      .catch((err: unknown) => {
        if (alive) setError(err instanceof Error ? err.message : 'Could not load this room.')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [id])

  // Booked times are looked up by the resolved room id, not the URL
  // reference (which may be a name slug, not the id).
  const roomId = room?.id
  useEffect(() => {
    if (!roomId || !date) {
      setDayBookings([])
      return
    }
    let alive = true
    setDayLoading(true)
    fetchDayBookings(roomId, date)
      .then((list) => {
        if (alive) setDayBookings(list)
      })
      .catch(() => {
        if (alive) setDayBookings([])
      })
      .finally(() => {
        if (alive) setDayLoading(false)
      })
    return () => {
      alive = false
    }
  }, [roomId, date])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setFormError(null)
    if (!user || !profile || !room) return
    if (!date) {
      setFormError('Please choose a date.')
      return
    }
    if (!purpose.trim()) {
      setFormError('Please write a short purpose for the booking.')
      return
    }
    if (end <= start) {
      setFormError('The end time must be later than the start time.')
      return
    }
    setSubmitting(true)
    try {
      await createBooking({
        roomId: room.id,
        userId: profile.id,
        date,
        start,
        end,
        purpose: purpose.trim(),
      })
      setSuccess(true)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Could not submit the request.'
      setFormError(message === CONFLICT_MESSAGE ? message : message)
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div className="page container"><p className="loading">Loading room…</p></div>
  if (error) {
    return (
      <div className="page container">
        <div className="alert alert-error" role="alert">{error}</div>
        <Link to="/rooms" className="btn btn-outline btn-sm back-btn">← Back to rooms</Link>
      </div>
    )
  }
  if (!room) {
    return (
      <div className="page container">
        <div className="empty">Room not found.</div>
        <Link to="/rooms" className="btn btn-outline btn-sm back-btn">← Back to rooms</Link>
      </div>
    )
  }

  if (success) {
    const shown = displayRoom(room)
    return (
      <div className="page container">
        <div className="alert alert-success" role="status">
          Request sent. {shown.room_name} on {fmtDate(`${date}T12:00:00+06:00`)}, {start} – {end} is now
          pending review.
        </div>
        <p>
          <button type="button" className="btn btn-primary" onClick={() => void navigate('/my-bookings')}>
            View My Bookings
          </button>{' '}
          <Link to="/rooms" className="btn btn-outline">Browse more rooms</Link>
        </p>
      </div>
    )
  }

  const shown = displayRoom(room)
  const isAdmin = profile?.role === 'admin'
  return (
    <div className="page container">
      <Link to="/rooms" className="btn btn-outline btn-sm back-btn">← Back to rooms</Link>
      <div className="detail-grid">
        <div>
          <div className="detail-photo">
            <img
              src={roomImage(room)}
              alt={`${shown.room_name} interior`}
              width={1200}
              height={800}
              loading="eager"
              fetchPriority="high"
            />
          </div>
          <h1>{shown.room_name}</h1>
          <p className="meta" style={{ color: 'var(--muted)' }}>
            {TYPE_LABELS[room.room_type]} · Capacity {room.capacity}
            {room.building ? ` · ${room.building}` : ''}
            {room.floor ? `, Floor ${room.floor}` : ''}
          </p>
          <div className="chip-row" style={{ marginBottom: 16 }}>
            {shown.equipment.map((item) => (
              <span key={item} className="chip">{item}</span>
            ))}
          </div>
          {shown.description && <p>{shown.description}</p>}
        </div>
        <div>
          <div className="card reveal">
            <h2>Request this room</h2>
            {isAdmin ? (
              <div className="alert alert-info" role="note" style={{ marginBottom: 0 }}>
                Admins cannot book rooms. Booking is for students — review
                requests in the <Link to="/admin">Admin Dashboard</Link>.
              </div>
            ) : !user ? (
              <p>
                <Link to="/login" className="btn btn-primary">Log in to request this room</Link>
              </p>
            ) : (
              <form className="form" onSubmit={onSubmit}>
                {formError && (
                  <div className="alert alert-error" role="alert">{formError}</div>
                )}
                <div className="field">
                  <label htmlFor="date">Date</label>
                  <input
                    id="date"
                    type="date"
                    min={todayDhaka()}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </div>
                <div className="form-row">
                  <div className="field">
                    <label htmlFor="start">Start time</label>
                    <input
                      id="start"
                      type="time"
                      value={start}
                      onChange={(e) => setStart(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="end">End time</label>
                    <input
                      id="end"
                      type="time"
                      value={end}
                      onChange={(e) => setEnd(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="purpose">Purpose</label>
                  <textarea
                    id="purpose"
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                    placeholder="e.g. CSE club weekly meeting"
                    maxLength={500}
                    required
                  />
                </div>
                <div>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? 'Sending…' : 'Submit booking request'}
                  </button>
                </div>
                <p style={{ fontSize: 14, color: 'var(--muted)' }}>
                  Times are Bangladesh Standard Time. Final availability is checked
                  by the database when you submit — an overlapping request is
                  rejected even if this page showed the slot as free.
                </p>
              </form>
            )}
          </div>

          <div className="card reveal" style={{ marginTop: 16 }}>
            <h2>About this room</h2>
            <ul className="about-list">
              <li>Type: {TYPE_LABELS[room.room_type]}</li>
              <li>Capacity: {room.capacity}</li>
              {room.building && <li>Building: {room.building}</li>}
              {room.floor && <li>Floor: {room.floor}</li>}
              {shown.equipment.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          {user && (
            <div className="card reveal" style={{ marginTop: 16 }}>
              <h2>Booked times {date ? `on ${fmtDate(`${date}T12:00:00+06:00`)}` : ''}</h2>
              {!date && <p className="meta" style={{ color: 'var(--muted)' }}>Choose a date to see booked times.</p>}
              {date && dayLoading && <p className="loading">Checking…</p>}
              {date && !dayLoading && dayBookings.length === 0 && (
                <p>No approved or pending bookings for this date yet.</p>
              )}
              {date && !dayLoading && dayBookings.map((b, i) => (
                <div key={i} className="booked-slot">
                  <span>{fmtTime(b.start_at)} – {fmtTime(b.end_at)}</span>
                  <StatusBadge status={b.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
