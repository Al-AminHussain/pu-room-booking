import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../lib/auth'
import { cancelBooking, fetchMyBookings, requestCancellation, withdrawCancellationRequest, type MyBooking } from '../lib/bookings'
import { cleanCode } from '../lib/rooms'
import { fmtDate, fmtTime } from '../lib/format'
import { StatusBadge } from '../components/StatusBadge'
import { ConfirmModal } from '../components/ConfirmModal'

export function MyBookings() {
  const { user } = useAuth()
  const [bookings, setBookings] = useState<MyBooking[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const [cancelTarget, setCancelTarget] = useState<MyBooking | null>(null)
  const [withdrawingId, setWithdrawingId] = useState<string | null>(null)
  const [withdrawTarget, setWithdrawTarget] = useState<MyBooking | null>(null)

  const load = useCallback(async () => {
    if (!user) return
    setLoading(true)
    try {
      setBookings(await fetchMyBookings(user.id))
      setError(null)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not load bookings.')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    void load()
  }, [load])

  /** Client-side search over the already-fetched bookings: room name or
   *  code (raw and display-cleaned — the live DB still carries the old
   *  "DEMO-" prefixes), purpose, or status text. */
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (q === '') return bookings
    return bookings.filter((b) => {
      const roomName = (b.rooms?.room_name ?? '').toLowerCase()
      const roomCode = b.rooms?.room_code ?? ''
      return (
        roomName.includes(q) ||
        roomCode.toLowerCase().includes(q) ||
        cleanCode(roomCode).toLowerCase().includes(q) ||
        b.purpose.toLowerCase().includes(q) ||
        b.status.toLowerCase().includes(q)
      )
    })
  }, [bookings, query])

  /** Runs only after the student confirms in the popup. Approved
   *  bookings need admin approval to cancel, so this only sends the
   *  request. Pending bookings cancel instantly, as before. */
  async function onConfirmCancel() {
    if (!cancelTarget) return
    setCancellingId(cancelTarget.id)
    try {
      if (cancelTarget.status === 'approved') {
        await requestCancellation(cancelTarget.id)
      } else {
        await cancelBooking(cancelTarget.id)
      }
      setCancelTarget(null)
      await load()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not cancel the booking.')
    } finally {
      setCancellingId(null)
    }
  }

  /** Runs only after the student confirms in the popup. Withdrawing
   *  takes the cancellation request back — the booking stays approved
   *  (or pending), only the request is cleared. */
  async function onConfirmWithdraw() {
    if (!withdrawTarget) return
    setWithdrawingId(withdrawTarget.id)
    try {
      await withdrawCancellationRequest(withdrawTarget.id)
      setWithdrawTarget(null)
      await load()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not withdraw the cancellation request.')
    } finally {
      setWithdrawingId(null)
    }
  }

  return (
    <div className="page container">
      <h1>My Bookings</h1>
      <p>Only your own bookings are shown here.</p>
      {loading && <p className="loading">Loading bookings…</p>}
      {error && (
        <div className="alert alert-error" role="alert">{error}</div>
      )}
      {!loading && !error && bookings.length === 0 && (
        <div className="empty">
          No bookings yet. <Link to="/rooms">Browse rooms</Link> to make a request.
        </div>
      )}
      {!loading && !error && bookings.length > 0 && (
        <div className="field" style={{ marginBottom: 16 }}>
          <label htmlFor="my-bookings-search">Search bookings</label>
          <input
            id="my-bookings-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by room, purpose or status"
            maxLength={100}
          />
        </div>
      )}
      {!loading && !error && bookings.length > 0 && shown.length === 0 && (
        <div className="empty">No bookings match your search.</div>
      )}
      <div className="grid" style={{ gap: 12 }}>
        {shown.map((b) => (
          <article key={b.id} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <h3 style={{ margin: 0 }}>{b.rooms?.room_name ?? 'Room'}</h3>
              {/* Display only: a requested cancellation reads as
                  "Cancellation pending" — the stored status stays
                  "approved" until the admin decides, so the room
                  stays blocked. */}
              {b.cancel_requested && b.status === 'approved' ? (
                <span className="badge badge-pending">Cancellation pending</span>
              ) : (
                <StatusBadge status={b.status} />
              )}
            </div>
            <dl className="kv" style={{ marginTop: 12 }}>
              <dt>Date</dt>
              <dd>{fmtDate(b.start_at)}</dd>
              <dt>Time</dt>
              <dd>{fmtTime(b.start_at)} – {fmtTime(b.end_at)} (Bangladesh time)</dd>
              <dt>Purpose</dt>
              <dd>{b.purpose}</dd>
              {b.review_note && (
                <>
                  <dt>Admin note</dt>
                  <dd>{b.review_note}</dd>
                </>
              )}
            </dl>
            {(b.status === 'pending' || b.status === 'approved') && (
              <div style={{ marginTop: 12 }}>
                {b.cancel_requested ? (
                  <div>
                    {b.status === 'approved' && (
                      <p style={{ color: 'var(--muted)', fontSize: 14, margin: '0 0 8px' }}>
                        Waiting for admin approval.
                      </p>
                    )}
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={withdrawingId === b.id}
                      onClick={() => setWithdrawTarget(b)}
                    >
                      {withdrawingId === b.id ? 'Withdrawing…' : 'Withdraw cancellation request'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    disabled={cancellingId === b.id}
                    onClick={() => setCancelTarget(b)}
                  >
                    {cancellingId === b.id
                      ? b.status === 'approved'
                        ? 'Sending…'
                        : 'Cancelling…'
                      : b.status === 'approved'
                        ? 'Request cancellation'
                        : 'Cancel booking'}
                  </button>
                )}
              </div>
            )}
          </article>
        ))}
      </div>
      {cancelTarget && (
        <ConfirmModal
          title={
            cancelTarget.status === 'approved'
              ? 'Request cancellation?'
              : 'Cancel this booking?'
          }
          confirmLabel={
            cancelTarget.status === 'approved'
              ? 'Send cancellation request'
              : 'Cancel booking'
          }
          confirmClass="btn-danger"
          busy={cancellingId === cancelTarget.id}
          onConfirm={() => void onConfirmCancel()}
          onClose={() => setCancelTarget(null)}
        >
          <p>
            <strong>{cancelTarget.rooms?.room_name ?? 'Room'}</strong>
          </p>
          <p>
            {fmtDate(cancelTarget.start_at)},{' '}
            {fmtTime(cancelTarget.start_at)} – {fmtTime(cancelTarget.end_at)}{' '}
            (Bangladesh time)
          </p>
          <p>Purpose: {cancelTarget.purpose}</p>
          <p>
            {cancelTarget.status === 'approved'
              ? 'This booking is already approved, so the cancellation goes to an admin for approval. The room stays booked until the admin approves.'
              : 'The time slot will free up for someone else.'}
          </p>
        </ConfirmModal>
      )}
      {withdrawTarget && (
        <ConfirmModal
          title="Withdraw cancellation request?"
          confirmLabel="Withdraw request"
          busy={withdrawingId === withdrawTarget.id}
          onConfirm={() => void onConfirmWithdraw()}
          onClose={() => setWithdrawTarget(null)}
        >
          <p>
            <strong>{withdrawTarget.rooms?.room_name ?? 'Room'}</strong>
          </p>
          <p>
            {fmtDate(withdrawTarget.start_at)},{' '}
            {fmtTime(withdrawTarget.start_at)} – {fmtTime(withdrawTarget.end_at)}{' '}
            (Bangladesh time)
          </p>
          <p>Purpose: {withdrawTarget.purpose}</p>
          <p>
            The booking stays{' '}
            {withdrawTarget.status === 'approved' ? 'approved' : 'pending'} — only
            the cancellation request is taken back.
          </p>
        </ConfirmModal>
      )}
    </div>
  )
}
