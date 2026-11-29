import { useCallback, useEffect, useState } from 'react'
import {
  fetchAllBookings,
  reviewBooking,
  type AdminBooking,
} from '../lib/bookings'
import type { BookingStatus } from '../lib/types'
import { fmtDate, fmtTime } from '../lib/format'
import { StatusBadge } from '../components/StatusBadge'

type Filter = BookingStatus | 'all'

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
]

export function Admin() {
  const [bookings, setBookings] = useState<AdminBooking[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('pending')
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [actingId, setActingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setBookings(await fetchAllBookings(filter))
      setError(null)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not load booking requests.')
    } finally {
      setLoading(false)
    }
  }, [filter])

  useEffect(() => {
    void load()
  }, [load])

  const counts = {
    pending: bookings.filter((b) => b.status === 'pending').length,
    approved: bookings.filter((b) => b.status === 'approved').length,
    rejected: bookings.filter((b) => b.status === 'rejected').length,
    cancelled: bookings.filter((b) => b.status === 'cancelled').length,
  }

  async function onReview(b: AdminBooking, status: 'approved' | 'rejected') {
    setActingId(b.id)
    setError(null)
    try {
      await reviewBooking(b.id, status, notes[b.id] ?? '')
      await load()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not update the booking.')
    } finally {
      setActingId(null)
    }
  }

  return (
    <div className="page container">
      <h1>Admin — Booking requests</h1>
      <p>
        Review student booking requests. Only pending requests can be approved
        or rejected.
      </p>

      <div className="stat-row">
        <div className="stat"><strong>{counts.pending}</strong><span>Pending</span></div>
        <div className="stat"><strong>{counts.approved}</strong><span>Approved</span></div>
        <div className="stat"><strong>{counts.rejected}</strong><span>Rejected</span></div>
        <div className="stat"><strong>{counts.cancelled}</strong><span>Cancelled</span></div>
      </div>

      <div className="filter-bar" role="group" aria-label="Filter by status">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            className="btn btn-outline btn-sm"
            aria-pressed={filter === f.value}
            onClick={() => setFilter(f.value)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="alert alert-error" role="alert">{error}</div>
      )}
      {loading && <p className="loading">Loading requests…</p>}
      {!loading && bookings.length === 0 && (
        <div className="empty">No booking requests match this filter.</div>
      )}
      {!loading && bookings.length > 0 && (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Student</th>
                <th>Room</th>
                <th>Purpose</th>
                <th>Date &amp; time</th>
                <th>Status</th>
                <th>Review</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => (
                <tr key={b.id}>
                  <td>{b.profiles?.full_name ?? 'Unknown'}</td>
                  <td>{b.rooms?.room_name ?? 'Room'}</td>
                  <td>{b.purpose}</td>
                  <td>
                    {fmtDate(b.start_at)}
                    <br />
                    {fmtTime(b.start_at)} – {fmtTime(b.end_at)}
                  </td>
                  <td>
                    <StatusBadge status={b.status} />
                    {b.review_note && (
                      <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>
                        Note: {b.review_note}
                      </div>
                    )}
                  </td>
                  <td>
                    {b.status === 'pending' ? (
                      <div className="review-box">
                        <label htmlFor={`note-${b.id}`} style={{ fontSize: 13, fontWeight: 600 }}>
                          Note (optional)
                        </label>
                        <textarea
                          id={`note-${b.id}`}
                          value={notes[b.id] ?? ''}
                          onChange={(e) =>
                            setNotes((prev) => ({ ...prev, [b.id]: e.target.value }))
                          }
                          placeholder="Reason for the decision"
                          maxLength={500}
                        />
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={actingId === b.id}
                            onClick={() => void onReview(b, 'approved')}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            disabled={actingId === b.id}
                            onClick={() => void onReview(b, 'rejected')}
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    ) : (
                      <span style={{ color: 'var(--muted)', fontSize: 13 }}>Decided</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
