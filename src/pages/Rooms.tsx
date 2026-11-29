import { useEffect, useMemo, useState } from 'react'
import { fetchRooms } from '../lib/bookings'
import type { Room, RoomType } from '../lib/types'
import { RoomCard } from '../components/RoomCard'

type Filter = 'all' | RoomType

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All rooms' },
  { value: 'classroom', label: 'Classrooms' },
  { value: 'lab', label: 'Labs' },
  { value: 'seminar_room', label: 'Seminar rooms' },
]

export function Rooms() {
  const [rooms, setRooms] = useState<Room[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('all')

  useEffect(() => {
    let alive = true
    fetchRooms()
      .then((list) => {
        if (alive) setRooms(list)
      })
      .catch((err: unknown) => {
        if (alive) setError(err instanceof Error ? err.message : 'Could not load rooms.')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [])

  const shown = useMemo(
    () => (filter === 'all' ? rooms : rooms.filter((r) => r.room_type === filter)),
    [rooms, filter],
  )

  return (
    <div className="page container">
      <h1>Rooms</h1>
      <p>
        Classrooms, labs and seminar rooms at University, -2.
        All rooms listed here are demo data until real inventory is confirmed.
      </p>
      <div className="filter-bar" role="group" aria-label="Filter by room type">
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
      {loading && <p className="loading">Loading rooms…</p>}
      {error && (
        <div className="alert alert-error" role="alert">{error}</div>
      )}
      {!loading && !error && shown.length === 0 && (
        <div className="empty">No rooms match this filter.</div>
      )}
      <div className="grid rooms-grid">
        {shown.map((room) => (
          <RoomCard key={room.id} room={room} />
        ))}
      </div>
    </div>
  )
}
