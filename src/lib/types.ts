export type Role = 'student' | 'admin'

export type RoomType = 'classroom' | 'lab' | 'seminar_room'

export type BookingStatus = 'pending' | 'approved' | 'rejected' | 'cancelled'

export interface Profile {
  id: string
  full_name: string
  student_id: string | null
  role: Role
  created_at: string
  updated_at: string
}

export interface Room {
  id: string
  room_code: string
  room_name: string
  room_type: RoomType
  building: string | null
  floor: string | null
  capacity: number
  equipment: string[]
  description: string | null
  /** Optional photo uploaded by an admin (Supabase Storage public URL).
   *  Null until migration 004 adds the column; the UI falls back to the
   *  bundled photo mapping when this is unset. */
  image_url: string | null
  is_active: boolean
  is_demo: boolean
  created_at: string
}

export interface Booking {
  id: string
  room_id: string
  user_id: string
  purpose: string
  start_at: string
  end_at: string
  status: BookingStatus
  reviewed_by: string | null
  reviewed_at: string | null
  review_note: string | null
  cancelled_at: string | null
  /** True while a cancellation request waits for an admin decision.
   *  The status stays 'approved' until then, so the room stays blocked.
   *  Null until migration 006 adds the columns. */
  cancel_requested: boolean
  cancel_requested_at: string | null
  created_at: string
  updated_at: string
}
