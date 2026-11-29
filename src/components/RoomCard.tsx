import { Link } from 'react-router'
import type { Room } from '../lib/types'

const TYPE_LABELS: Record<Room['room_type'], string> = {
  classroom: 'Classroom',
  lab: 'Lab',
  seminar_room: 'Seminar room',
}

export function RoomCard({ room }: { room: Room }) {
  const shownEquipment = room.equipment.slice(0, 3)
  const extra = room.equipment.length - shownEquipment.length
  return (
    <article className="card room-card">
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
        <Link to={`/rooms/${room.id}`} className="btn btn-navy btn-sm">
          View &amp; book
        </Link>
      </div>
    </article>
  )
}
