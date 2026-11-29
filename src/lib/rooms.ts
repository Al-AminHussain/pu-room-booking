import type { Room } from './types'

/** Local room photographs, bundled with the app (no external URLs).
 *  Keys are clean room codes. The live database still carries the old
 *  "DEMO-" code prefix, so the lookup strips it first — both the old
 *  codes and a fresh clean seed map to the right photo. */
const BY_CODE: Record<string, string> = {
  '101': '/images/rooms/classroom-101.jpg',
  '102': '/images/rooms/classroom-102.jpg',
  '201': '/images/rooms/classroom-201.jpg',
  '202': '/images/rooms/classroom-202.jpg',
  '301': '/images/rooms/classroom-301.jpg',
  'SEM-A': '/images/rooms/seminar-a.jpg',
  'SEM-B': '/images/rooms/seminar-b.jpg',
  'LAB-1': '/images/rooms/computer-lab-1.jpg',
  'LAB-2': '/images/rooms/computer-lab-2.jpg',
  'SCI-1': '/images/rooms/science-lab-1.jpg',
}

const BY_TYPE: Record<Room['room_type'], string> = {
  classroom: '/images/rooms/classroom-101.jpg',
  lab: '/images/rooms/computer-lab-1.jpg',
  seminar_room: '/images/rooms/seminar-a.jpg',
}

function cleanCode(code: string): string {
  return code.replace(/^DEMO-/i, '').trim()
}

export { cleanCode }

/** URL slug for a room, from its display name: lowercase, spaces become
 *  hyphens, anything else unsafe is dropped. "Computer Lab 1" becomes
 *  "computer-lab-1". Falls back to the clean room code if the name
 *  slugifies to nothing. */
export function roomSlug(room: Room): string {
  const slug = cleanRoomName(room.room_name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || cleanCode(room.room_code).toLowerCase()
}

/** A room's photo: an admin-uploaded image wins when set, otherwise the
 *  bundled photo for the room code, otherwise a generic photo for the
 *  room type. */
export function roomImage(room: Room): string {
  return (
    room.image_url ??
    BY_CODE[cleanCode(room.room_code)] ??
    BY_TYPE[room.room_type]
  )
}

export const HERO_IMAGE = '/images/hero.jpg'

/** The live database still stores the old "DEMO - ..." room names and
 *  "(demo)" equipment labels. Strip them at display time so the site
 *  never shows them; the database itself is untouched. */
export function cleanRoomName(name: string): string {
  return name
    .replace(/^\s*demo\s*[-–—:.]?\s*/i, '')
    .replace(/\s*\(demo\)\s*/gi, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

export function cleanEquipment(item: string): string {
  return item
    .replace(/\s*\(demo\)\s*/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

export function cleanDescription(desc: string | null | undefined): string | null {
  if (!desc) return null
  if (/demo/i.test(desc)) return null
  return desc
}

export function displayRoom(room: Room): Room {
  return {
    ...room,
    room_name: cleanRoomName(room.room_name),
    equipment: room.equipment.map(cleanEquipment),
    description: cleanDescription(room.description),
  }
}
