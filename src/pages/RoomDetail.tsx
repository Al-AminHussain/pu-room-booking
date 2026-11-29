import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useAuth } from '../lib/auth'
import {
  CONFLICT_MESSAGE,
  createBooking,
  fetchMyRoomBookings,
  fetchRoomByRef,
  fetchRoomDayBusy,
  type BusyRange,
  type MyRoomBooking,
} from '../lib/bookings'
import type { Room } from '../lib/types'
import { fmtDate, fmtTime, toDhakaISO, todayDhaka } from '../lib/format'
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
  const [myBookings, setMyBookings] = useState<MyRoomBooking[]>([])
  const [busy, setBusy] = useState<BusyRange[] | null>(null)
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

  // The signed-in user's own active bookings for this room. Used only
  // for the proactive duplicate warning below — the database exclusion
  // constraint still makes the final decision at submission time.
  const roomId = room?.id
  const userId = user?.id
  useEffect(() => {
    if (!roomId || !userId) {
      setMyBookings([])
      return
    }
    let alive = true
    fetchMyRoomBookings(roomId, userId)
      .then((list) => {
        if (alive) setMyBookings(list)
      })
      .catch(() => {
        // Advisory lookup failed: fail open and let the database decide.
        if (alive) setMyBookings([])
      })
    return () => {
      alive = false
    }
  }, [roomId, userId])

  // Availability calendar day: the form's selected date, or today in
  // Dhaka when nothing is picked yet. Refetches whenever the date changes.
  const calDay = date || todayDhaka()

  // Busy ranges for the calendar day, from the room_day_busy database
  // function. Null means the function is unavailable (migration not
  // applied yet) — the calendar hides itself and the booking form keeps
  // working. Advisory display only; the database exclusion constraint
  // still makes the final decision at submission time.
  useEffect(() => {
    if (!roomId) return
    let alive = true
    fetchRoomDayBusy(roomId, calDay).then((list) => {
      if (alive) setBusy(list)
    })
    return () => {
      alive = false
    }
  }, [roomId, calDay])

  // Hourly slots 08:00–18:00. A slot is busy when its half-open hour
  // overlaps any busy range — the same half-open rule as the database
  // exclusion constraint, so back-to-back times do not conflict.
  const slotBusy = (hour: number) => {
    if (!busy) return false
    const slotStart = Date.parse(
      toDhakaISO(calDay, `${String(hour).padStart(2, '0')}:00`),
    )
    const slotEnd = Date.parse(
      toDhakaISO(calDay, `${String(hour + 1).padStart(2, '0')}:00`),
    )
    return busy.some(
      (b) => slotStart < Date.parse(b.end_at) && slotEnd > Date.parse(b.start_at),
    )
  }

  // A free slot fills the form: start at the slot hour, end one hour
  // later, and the form date follows the calendar day.
  function pickSlot(hour: number) {
    setStart(`${String(hour).padStart(2, '0')}:00`)
    setEnd(`${String(hour + 1).padStart(2, '0')}:00`)
    if (date !== calDay) setDate(calDay)
  }

  // Half-open overlap: an existing booking blocks the selected time when
  // the intervals share any instant; back-to-back times do not conflict.
  const duplicate = useMemo(() => {
    if (!user || !date || end <= start) return null
    const selStart = Date.parse(toDhakaISO(date, start))
    const selEnd = Date.parse(toDhakaISO(date, end))
    for (const b of myBookings) {
      if (selStart < Date.parse(b.end_at) && selEnd > Date.parse(b.start_at)) {
        return b
      }
    }
    return null
  }, [user, date, start, end, myBookings])

  const duplicateMessage = duplicate
    ? duplicate.status === 'approved'
      ? 'You already have an approved booking for this room at this time.'
      : 'You already have a pending request for this room at this time.'
    : null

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
    if (duplicateMessage) {
      setFormError(duplicateMessage)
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
        <div className="empty">This room is not available.</div>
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
      <div className="detail-head">
        <h1>{shown.room_name}</h1>
        <p className="meta" style={{ color: 'var(--muted)' }}>
          {TYPE_LABELS[room.room_type]} · Capacity {room.capacity}
          {room.building ? ` · ${room.building}` : ''}
          {room.floor ? `, Floor ${room.floor}` : ''}
        </p>
        <div className="chip-row">
          {shown.equipment.map((item) => (
            <span key={item} className="chip">{item}</span>
          ))}
        </div>
        {shown.description && <p>{shown.description}</p>}
      </div>
      <div className="detail-grid">
        <div className="detail-side">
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
                {duplicateMessage && !formError && (
                  <div className="alert alert-error" role="alert">{duplicateMessage}</div>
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
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={submitting || !!duplicate}
                  >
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

          {busy !== null && (
            <div className="card reveal" style={{ marginTop: 16 }}>
              <h2>Availability</h2>
              <p style={{ color: 'var(--muted)', marginBottom: 0 }}>
                {fmtDate(`${calDay}T12:00:00+06:00`)}
              </p>
              <div className="avail-grid">
                {[8, 9, 10, 11, 12, 13, 14, 15, 16, 17].map((hour) => {
                  const isBusy = slotBusy(hour)
                  const label = fmtTime(
                    toDhakaISO(calDay, `${String(hour).padStart(2, '0')}:00`),
                  )
                  return (
                    <button
                      key={hour}
                      type="button"
                      className={`avail-slot${isBusy ? ' busy' : ''}`}
                      disabled={isBusy}
                      onClick={() => pickSlot(hour)}
                      aria-label={
                        isBusy
                          ? `${label}, booked`
                          : `${label}, free — select this hour`
                      }
                    >
                      <span>{label}</span>
                      <span>{isBusy ? 'Booked' : 'Free'}</span>
                    </button>
                  )
                })}
              </div>
              <p className="avail-legend">
                <span className="avail-dot free" /> Free
                <span className="avail-dot busy" /> Booked
              </p>
              <p style={{ fontSize: 14, color: 'var(--muted)', marginBottom: 0 }}>
                Tap a free hour to fill the booking form. Final availability
                is checked by the database when you submit.
              </p>
            </div>
          )}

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
        </div>
      </div>
    </div>
  )
}
