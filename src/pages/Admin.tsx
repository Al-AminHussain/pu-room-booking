import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  fetchAllBookings,
  reviewBooking,
  type AdminBooking,
} from '../lib/bookings'
import type { BookingStatus } from '../lib/types'
import { cleanCode, cleanRoomName } from '../lib/rooms'
import { fmtDate, fmtTime } from '../lib/format'
import { StatusBadge } from '../components/StatusBadge'
import { ConfirmModal } from '../components/ConfirmModal'
import { AdminRooms } from '../components/AdminRooms'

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
  const [search, setSearch] = useState('')
  const [tab, setTab] = useState<'bookings' | 'rooms'>('bookings')
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [actingId, setActingId] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<{
    booking: AdminBooking
    status: 'approved' | 'rejected'
  } | null>(null)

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

  /** Search (client-side, over the fetched rows) + pending-first sort.
   *  The search combines with the status filter: both apply at once.
   *  Pending requests — the ones still awaiting a decision — always sit
   *  on top; decided requests go below. Within each group the fetched
   *  order is kept (Array.sort is stable). In a single-status view every
   *  row shares the status, so the sort is a no-op there. */
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered =
      q === ''
        ? bookings
        : bookings.filter((b) => {
            const roomName = cleanRoomName(b.rooms?.room_name ?? '').toLowerCase()
            const roomCode = (b.rooms?.room_code ?? '').toLowerCase()
            const roomCodeClean = cleanCode(b.rooms?.room_code ?? '').toLowerCase()
            const student = (b.profiles?.full_name ?? '').toLowerCase()
            const purpose = b.purpose.toLowerCase()
            return (
              roomName.includes(q) ||
              roomCode.includes(q) ||
              roomCodeClean.includes(q) ||
              student.includes(q) ||
              purpose.includes(q)
            )
          })
    return [...filtered].sort(
      (a, b) =>
        (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1),
    )
  }, [bookings, search])

  /** Runs only after the admin confirms in the popup. */
  async function onConfirmReview() {
    if (!confirm) return
    const { booking, status } = confirm
    setActingId(booking.id)
    setError(null)
    try {
      await reviewBooking(booking.id, status, notes[booking.id] ?? '')
      setNotes((prev) => {
        const next = { ...prev }
        delete next[booking.id]
        return next
      })
      setConfirm(null)
      await load()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not update the booking.')
    } finally {
      setActingId(null)
    }
  }

  return (
    <div className="page container">
      <h1>{tab === 'bookings' ? 'Admin — Booking requests' : 'Admin — Rooms'}</h1>

      <div className="filter-bar" role="group" aria-label="Admin sections">
        <button
          type="button"
          className="btn btn-outline btn-sm"
          aria-pressed={tab === 'bookings'}
          onClick={() => setTab('bookings')}
        >
          Booking requests
        </button>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          aria-pressed={tab === 'rooms'}
          onClick={() => setTab('rooms')}
        >
          Rooms
        </button>
      </div>

      {tab === 'rooms' ? (
        <AdminRooms />
      ) : (
        <>
          <p>
            Review student booking requests. Only pending requests can be
            approved or rejected.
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

      <div className="field" style={{ maxWidth: 360 }}>
        <label htmlFor="admin-request-search">Search requests</label>
        <input
          id="admin-request-search"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by room, student or purpose"
          maxLength={100}
        />
      </div>

      {error && (
        <div className="alert alert-error" role="alert">{error}</div>
      )}
      {loading && <p className="loading">Loading requests…</p>}
      {!loading && bookings.length === 0 && (
        <div className="empty">No booking requests match this filter.</div>
      )}
      {!loading && bookings.length > 0 && shown.length === 0 && (
        <div className="empty">No booking requests match your search.</div>
      )}
      {!loading && shown.length > 0 && (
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
              {shown.map((b) => (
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
                            onClick={() => setConfirm({ booking: b, status: 'approved' })}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            disabled={actingId === b.id}
                            onClick={() => setConfirm({ booking: b, status: 'rejected' })}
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
      {confirm && (
        <ConfirmModal
          title={
            confirm.status === 'approved'
              ? 'Approve this request?'
              : 'Reject this request?'
          }
          confirmLabel={
            confirm.status === 'approved' ? 'Approve request' : 'Reject request'
          }
          confirmClass={
            confirm.status === 'approved' ? 'btn-primary' : 'btn-danger'
          }
          busy={actingId === confirm.booking.id}
          onConfirm={() => void onConfirmReview()}
          onClose={() => setConfirm(null)}
        >
          <p>
            <strong>{confirm.booking.rooms?.room_name ?? 'Room'}</strong>
            {' — '}
            {confirm.booking.profiles?.full_name ?? 'Unknown student'}
          </p>
          <p>
            {fmtDate(confirm.booking.start_at)},{' '}
            {fmtTime(confirm.booking.start_at)} – {fmtTime(confirm.booking.end_at)}
          </p>
          <p>Purpose: {confirm.booking.purpose}</p>
          {notes[confirm.booking.id]?.trim() && (
            <p>Note: “{notes[confirm.booking.id].trim()}”</p>
          )}
          <p>
            {confirm.status === 'approved'
              ? 'The student will see this booking as approved.'
              : 'The student will see this booking as rejected.'}
          </p>
        </ConfirmModal>
      )}
        </>
      )}
    </div>
  )
}
