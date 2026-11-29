import { Link } from 'react-router'
import type { Room } from '../lib/types'
import { roomImage } from '../lib/rooms'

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
  const shownEquipment = room.equipment.slice(0, 3)
  const extra = room.equipment.length - shownEquipment.length
  return (
    <article className="card room-card">
      <Link
        to={`/rooms/${room.id}`}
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
        <h3>{room.room_name}</h3>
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
        <div className="chip-row">
          {room.is_demo && <span className="badge badge-demo">Demo data</span>}
        </div>
        <div>
          <Link to={`/rooms/${room.id}`} className="btn btn-primary btn-sm">
            View &amp; book
          </Link>
        </div>
      </div>
    </article>
  )
}
