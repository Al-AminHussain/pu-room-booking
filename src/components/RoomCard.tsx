import { Link } from 'react-router'
import type { Room } from '../lib/types'
import { displayRoom, roomImage, roomSlug } from '../lib/rooms'
import { useAuth } from '../lib/auth'

const TYPE_LABELS: Record<Room['room_type'], string> = {
  classroom: 'Classroom',
  lab: 'Lab',
  seminar_room: 'Seminar room',
}

export function RoomCard({
  room,
  eager = false,
}: {
  room: Room
  eager?: boolean
}) {
  const shown = displayRoom(room)
  const shownEquipment = shown.equipment.slice(0, 3)
  const extra = shown.equipment.length - shownEquipment.length
  const { profile } = useAuth()
  const isAdmin = profile?.role === 'admin'
  const detailUrl = `/rooms/${roomSlug(room)}`
  return (
    <article className="card room-card reveal">
      <Link
        to={detailUrl}
        className="room-photo"
        tabIndex={-1}
        aria-hidden="true"
      >
        <img
          src={roomImage(room)}
          alt=""
          width={1920}
          height={1280}
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={eager ? 'high' : undefined}
        />
      </Link>
      <div className="room-card-body">
        <h3>{shown.room_name}</h3>
        <p className="meta">
          {TYPE_LABELS[room.room_type]} · Capacity {room.capacity}
        </p>
        <div className="grow">
          <div className="chip-row">
            {shownEquipment.map((item) => (
              <span key={item} className="chip">{item}</span>
            ))}
            {extra > 0 && <span className="chip">+{extra} more</span>}
          </div>
        </div>
        <div>
          <Link to={detailUrl} className="btn btn-primary btn-sm">
            {isAdmin ? 'View room' : 'View & book'}
          </Link>
        </div>
      </div>
    </article>
  )
}
