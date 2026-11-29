import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../lib/auth'
import { cancelBooking, fetchMyBookings, type MyBooking } from '../lib/bookings'
import { fmtDate, fmtTime } from '../lib/format'
import { StatusBadge } from '../components/StatusBadge'

export function MyBookings() {
  const { user } = useAuth()
  const [bookings, setBookings] = useState<MyBooking[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [cancellingId, setCancellingId] = useState<string | null>(null)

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

  async function onCancel(b: MyBooking) {
    const ok = window.confirm(
      `Cancel the booking for ${b.rooms?.room_name ?? 'this room'} on ${fmtDate(b.start_at)}, ${fmtTime(b.start_at)} – ${fmtTime(b.end_at)}?`,
    )
    if (!ok) return
    setCancellingId(b.id)
    try {
      await cancelBooking(b.id)
      await load()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not cancel the booking.')
    } finally {
      setCancellingId(null)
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
      <div className="grid" style={{ gap: 12 }}>
        {bookings.map((b) => (
          <article key={b.id} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <h3 style={{ margin: 0 }}>{b.rooms?.room_name ?? 'Room'}</h3>
              <StatusBadge status={b.status} />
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
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  disabled={cancellingId === b.id}
                  onClick={() => void onCancel(b)}
                >
                  {cancellingId === b.id ? 'Cancelling…' : 'Cancel booking'}
                </button>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  )
}
