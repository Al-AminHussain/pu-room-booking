import type { Room } from './types'

/** Local room photographs, bundled with the app (no external URLs). */
const BY_CODE: Record<string, string> = {
  'DEMO-101': '/images/rooms/classroom-101.jpg',
  'DEMO-102': '/images/rooms/classroom-102.jpg',
  'DEMO-201': '/images/rooms/classroom-201.jpg',
  'DEMO-202': '/images/rooms/classroom-202.jpg',
  'DEMO-301': '/images/rooms/classroom-301.jpg',
  'DEMO-SEM-A': '/images/rooms/seminar-a.jpg',
  'DEMO-SEM-B': '/images/rooms/seminar-b.jpg',
  'DEMO-LAB-1': '/images/rooms/computer-lab-1.jpg',
  'DEMO-LAB-2': '/images/rooms/computer-lab-2.jpg',
  'DEMO-SCI-1': '/images/rooms/science-lab-1.jpg',
}

const BY_TYPE: Record<Room['room_type'], string> = {
  classroom: '/images/rooms/classroom-101.jpg',
  lab: '/images/rooms/computer-lab-1.jpg',
  seminar_room: '/images/rooms/seminar-a.jpg',
}

export function roomImage(room: Room): string {
  return BY_CODE[room.room_code] ?? BY_TYPE[room.room_type]
}

export const HERO_IMAGE = '/images/hero.jpg'
