import { supabase } from './supabase'
import type { Booking, BookingStatus, Room } from './types'
import { toDhakaISO } from './format'
import { cleanRoomName, cleanCode, displayRoom, roomSlug } from './rooms'

export const CONFLICT_MESSAGE =
  'This room is already requested or approved for part of the selected time. Please choose another time or room.'

// User-facing errors must never expose raw database messages (table names,
// error codes). The raw error goes to the console for debugging only.
function userError(logLabel: string, error: unknown, fallback: string): Error {
  console.error(logLabel, error)
  return new Error(fallback)
}

export async function fetchRooms(): Promise<Room[]> {
  const { data, error } = await supabase
    .from('rooms')
    .select('*')
    .eq('is_active', true)
    .order('room_name')
  if (error) throw userError('fetchRooms failed:', error, 'Could not load rooms.')
  return ((data ?? []) as Room[]).map(displayRoom)
}

/** Every room, including inactive ones. For the admin dashboard only —
 *  the rooms RLS select policy shows inactive rooms to admins alone,
 *  so a student calling this sees active rooms only. */
export async function fetchAllRooms(): Promise<Room[]> {
  const { data, error } = await supabase
    .from('rooms')
    .select('*')
    .order('room_name')
  if (error) throw userError('fetchAllRooms failed:', error, 'Could not load rooms.')
  return ((data ?? []) as Room[]).map(displayRoom)
}

export interface RoomInput {
  room_code: string
  room_name: string
  room_type: Room['room_type']
  capacity: number
  building: string | null
  floor: string | null
  equipment: string[]
}

/** Admin only: add a room. Admin-added rooms are real rooms, not demo
 *  data. Requires migration 003 (admin insert policy + grant). */
export async function createRoom(input: RoomInput): Promise<Room> {
  const { data, error } = await supabase
    .from('rooms')
    .insert({
      room_code: input.room_code,
      room_name: input.room_name,
      room_type: input.room_type,
      capacity: input.capacity,
      building: input.building,
      floor: input.floor,
      equipment: input.equipment,
      is_demo: false,
    })
    .select('*')
    .single()
  if (error) {
    // 23505 = a unique constraint rejected the insert. Postgres names
    // the violated constraint/index in the message, so the room-name
    // index (migration 004) is distinguishable from the room_code
    // unique constraint.
    const kind = roomUniqueKind(error)
    if (kind === 'name') {
      throw new Error('A room with this name already exists.')
    }
    if (kind === 'code') {
      throw new Error('A room with this code already exists.')
    }
    throw userError('createRoom failed:', error, 'Could not add the room. Please try again.')
  }
  return displayRoom(data as Room)
}

/** Which unique constraint a 23505 error came from, by the constraint /
 *  index name Postgres reports in the message. Null when the error is
 *  not a unique violation. */
function roomUniqueKind(error: { code?: string; message?: string }): 'name' | 'code' | null {
  if (error.code !== '23505') return null
  return error.message?.includes(ROOM_NAME_INDEX) ? 'name' : 'code'
}

/** Unique index on lower(btrim(room_name)) — see migration 004. */
const ROOM_NAME_INDEX = 'rooms_name_lower_idx'

/** Room photos live in this Supabase Storage bucket (migration 004).
 *  Uploads are admin-only by policy; reads are public because the
 *  bucket itself is public. */
const ROOM_IMAGE_BUCKET = 'room-images'

/** Maximum room photo size: 5 MB. */
export const ROOM_IMAGE_MAX_BYTES = 5 * 1024 * 1024

export const ROOM_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

function sanitiseRoomImageName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? 'room-photo'
  const cleaned = base.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+/, '')
  return cleaned || 'room-photo'
}

/** Upload a room photo to Supabase Storage and return its public URL.
 *  Throws on any failure — callers must fail soft (the room itself is
 *  already created) and tell the admin the image could not be uploaded.
 *  Requires migration 004 (bucket + image_url column); if the bucket is
 *  not applied yet this throws and the caller warns instead of breaking
 *  the room insert. */
export async function uploadRoomImage(roomId: string, file: File): Promise<string> {
  const path = `rooms/${roomId}/${Date.now()}-${sanitiseRoomImageName(file.name)}`
  const { error } = await supabase.storage
    .from(ROOM_IMAGE_BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false })
  if (error) {
    throw userError('uploadRoomImage failed:', error, 'Could not upload the room image.')
  }
  const { data } = supabase.storage.from(ROOM_IMAGE_BUCKET).getPublicUrl(path)
  return data.publicUrl
}

/** Admin only: set or clear a room's photo URL. Used after an image
 *  upload (or removal); the room itself is created/updated first, so a
 *  failure here never loses the room. Requires migration 004. */
export async function updateRoomImage(id: string, imageUrl: string | null): Promise<void> {
  const { error } = await supabase
    .from('rooms')
    .update({ image_url: imageUrl })
    .eq('id', id)
  if (error) {
    throw userError('updateRoomImage failed:', error, 'Could not save the room image.')
  }
}

/** Public URL prefix for files in the room-images bucket. A room photo
 *  URL is this prefix plus the storage path (rooms/<room-id>/<file>). */
const ROOM_IMAGE_PUBLIC_URL_PREFIX =
  'https://vohouwuiaileykvyxwsi.supabase.co/storage/v1/object/public/room-images/'

/** Delete a room photo from Storage, best-effort. The URL must be a
 *  room-images public URL; anything else (bundled photos, external
 *  URLs) is left alone. A failure never throws — the caller must not
 *  lose the room update because the file delete failed. Requires
 *  migration 005 (admin DELETE policy); without it the call reports
 *  success while the file stays, so the column update stays the source
 *  of truth. */
export async function removeRoomImage(imageUrl: string | null): Promise<void> {
  if (!imageUrl || !imageUrl.startsWith(ROOM_IMAGE_PUBLIC_URL_PREFIX)) return
  const path = imageUrl.slice(ROOM_IMAGE_PUBLIC_URL_PREFIX.length)
  if (!path) return
  const { error } = await supabase.storage.from(ROOM_IMAGE_BUCKET).remove([path])
  if (error) {
    console.error('removeRoomImage failed:', error)
  }
}

export interface RoomUpdate {
  room_name: string
  room_type: Room['room_type']
  capacity: number
  building: string | null
  floor: string | null
  equipment: string[]
}

/** Admin only: edit a room's details. The room code is never changed
 *  here — it is the room's identity. Requires migration 003. */
export async function updateRoom(id: string, input: RoomUpdate): Promise<Room> {
  const { data, error } = await supabase
    .from('rooms')
    .update({
      room_name: input.room_name,
      room_type: input.room_type,
      capacity: input.capacity,
      building: input.building,
      floor: input.floor,
      equipment: input.equipment,
    })
    .eq('id', id)
    .select('*')
    .single()
  if (error) {
    // The room code is never changed here, so a 23505 can only be the
    // room-name index (migration 004).
    if (roomUniqueKind(error) !== null) {
      throw new Error('A room with this name already exists.')
    }
    throw userError('updateRoom failed:', error, 'Could not save the room. Please try again.')
  }
  return displayRoom(data as Room)
}

/** Admin only: deactivate or reactivate a room. This changes only the
 *  is_active flag — no booking record is touched, and the existing
 *  insert trigger blocks new bookings for an inactive room. Requires
 *  migration 003. */
export async function setRoomActive(id: string, isActive: boolean): Promise<Room> {
  const { data, error } = await supabase
    .from('rooms')
    .update({ is_active: isActive })
    .eq('id', id)
    .select('*')
    .single()
  if (error) {
    throw userError(
      'setRoomActive failed:',
      error,
      isActive ? 'Could not reactivate the room. Please try again.' : 'Could not deactivate the room. Please try again.',
    )
  }
  return displayRoom(data as Room)
}

export async function fetchRoom(id: string): Promise<Room | null> {
  const { data, error } = await supabase
    .from('rooms')
    .select('*')
    .eq('id', id)
    .eq('is_active', true)
    .maybeSingle()
  if (error) throw userError('fetchRoom failed:', error, 'Could not load this room.')
  const room = (data as Room | null) ?? null
  return room ? displayRoom(room) : null
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Resolve a room detail reference: a name slug (e.g. computer-lab-1),
 *  a room code (e.g. LAB-1), or the raw id. Slugs are the canonical
 *  links; ids and codes keep old links and bookmarks working. */
export async function fetchRoomByRef(ref: string): Promise<Room | null> {
  if (UUID_RE.test(ref)) return fetchRoom(ref)
  const { data, error } = await supabase
    .from('rooms')
    .select('*')
    .eq('is_active', true)
  if (error) throw userError('fetchRoom failed:', error, 'Could not load this room.')
  const rooms = ((data ?? []) as Room[]).map(displayRoom)
  const needle = ref.toLowerCase()
  return (
    rooms.find((r) => roomSlug(r) === needle) ??
    rooms.find((r) => cleanCode(r.room_code).toLowerCase() === needle) ??
    null
  )
}

export interface MyRoomBooking {
  start_at: string
  end_at: string
  status: BookingStatus
}

/** The signed-in user's own active bookings for one room (pending or
 *  approved). Advisory only — the database exclusion constraint makes
 *  the final decision at submission time. */
export async function fetchMyRoomBookings(
  roomId: string,
  userId: string,
): Promise<MyRoomBooking[]> {
  const { data, error } = await supabase
    .from('bookings')
    .select('start_at, end_at, status')
    .eq('room_id', roomId)
    .eq('user_id', userId)
    .in('status', ['pending', 'approved'])
    .order('start_at')
  if (error) {
    throw userError(
      'fetchMyRoomBookings failed:',
      error,
      'Could not load your bookings for this room.',
    )
  }
  return (data ?? []) as MyRoomBooking[]
}

export interface BusyRange {
  start_at: string
  end_at: string
}

/** Busy ranges for one room on one Dhaka calendar day, from the
 *  room_day_busy database function. Returns null when the function is
 *  unavailable (for example the migration has not been applied yet) —
 *  the caller hides the calendar and the booking form keeps working.
 *  Only start/end times are returned; no user ids, no purposes. */
export async function fetchRoomDayBusy(
  roomId: string,
  day: string,
): Promise<BusyRange[] | null> {
  const { data, error } = await supabase.rpc('room_day_busy', {
    p_room_id: roomId,
    p_day: day,
  })
  if (error) {
    console.error('fetchRoomDayBusy failed:', error)
    return null
  }
  return (data ?? []) as BusyRange[]
}

export async function createBooking(input: {
  roomId: string
  userId: string
  date: string
  start: string
  end: string
  purpose: string
}): Promise<Booking> {
  const { data, error } = await supabase
    .from('bookings')
    .insert({
      room_id: input.roomId,
      user_id: input.userId,
      purpose: input.purpose,
      start_at: toDhakaISO(input.date, input.start),
      end_at: toDhakaISO(input.date, input.end),
      status: 'pending',
    })
    .select('*')
    .single()
  if (error) {
    // 23P01 = the exclusion constraint rejected an overlapping booking.
    if (error.code === '23P01') throw new Error(CONFLICT_MESSAGE)
    // The insert trigger's own message is safe to show (no internals).
    if (error.message.includes('Room is not available')) {
      throw new Error('Room is not available for booking.')
    }
    throw userError(
      'createBooking failed:',
      error,
      'Could not submit the request. Please try again.',
    )
  }
  return data as Booking
}

export type MyBooking = Booking & {
  rooms: Pick<Room, 'room_name' | 'room_code' | 'room_type'> | null
}

export async function fetchMyBookings(userId: string): Promise<MyBooking[]> {
  const { data, error } = await supabase
    .from('bookings')
    .select('*, rooms(room_name, room_code, room_type)')
    .eq('user_id', userId)
    .order('start_at', { ascending: false })
  if (error) {
    throw userError('fetchMyBookings failed:', error, 'Could not load your bookings.')
  }
  return ((data ?? []) as MyBooking[]).map((b) => ({
    ...b,
    rooms: b.rooms ? { ...b.rooms, room_name: cleanRoomName(b.rooms.room_name) } : null,
  }))
}

export async function cancelBooking(id: string): Promise<void> {
  const { error } = await supabase
    .from('bookings')
    .update({ status: 'cancelled' })
    .eq('id', id)
  if (error) {
    throw userError('cancelBooking failed:', error, 'Could not cancel the booking.')
  }
}

/** Student: ask an admin to cancel an approved booking. The status stays
 *  'approved' — and the room stays blocked — until the admin decides.
 *  The trigger stamps when the request was made. Requires migration 006. */
export async function requestCancellation(id: string): Promise<void> {
  const { error } = await supabase
    .from('bookings')
    .update({ cancel_requested: true })
    .eq('id', id)
  if (error) {
    throw userError(
      'requestCancellation failed:',
      error,
      'Could not send the cancellation request. Please try again.',
    )
  }
}

/** Student: withdraw a cancellation request they sent earlier. The
 *  status does not change — an approved booking goes back to plain
 *  "Approved". The trigger clears the request time. Requires
 *  migration 009. */
export async function withdrawCancellationRequest(id: string): Promise<void> {
  const { error } = await supabase
    .from('bookings')
    .update({ cancel_requested: false, cancel_requested_at: null })
    .eq('id', id)
  if (error) {
    throw userError(
      'withdrawCancellationRequest failed:',
      error,
      'Could not withdraw the cancellation request. Please try again.',
    )
  }
}

export type AdminBooking = Booking & {
  rooms: Pick<Room, 'room_name' | 'room_code' | 'room_type'> | null
  profiles: { full_name: string } | null
}

export async function fetchAllBookings(
  status: BookingStatus | 'all',
): Promise<AdminBooking[]> {
  let query = supabase
    .from('bookings')
    .select(
      '*, rooms(room_name, room_code, room_type), profiles!bookings_user_id_fkey(full_name)',
    )
    .order('created_at', { ascending: false })
  if (status !== 'all') query = query.eq('status', status)
  const { data, error } = await query
  if (error) {
    throw userError('fetchAllBookings failed:', error, 'Could not load booking requests.')
  }
  return ((data ?? []) as AdminBooking[]).map((b) => ({
    ...b,
    rooms: b.rooms ? { ...b.rooms, room_name: cleanRoomName(b.rooms.room_name) } : null,
  }))
}

export async function reviewBooking(
  id: string,
  status: 'approved' | 'rejected',
  note: string,
): Promise<void> {
  // reviewed_by / reviewed_at are stamped by the database trigger, never
  // trusted from the client.
  const { error } = await supabase
    .from('bookings')
    .update({ status, review_note: note.trim() || null })
    .eq('id', id)
  if (error) {
    throw userError('reviewBooking failed:', error, 'Could not update the booking.')
  }
}

/** Admin only: approve (status -> cancelled) or decline a cancellation
 *  request. The trigger stamps cancelled_at on approval and clears the
 *  request flags either way. Requires migration 006. */
export async function decideCancellation(
  id: string,
  approve: boolean,
): Promise<void> {
  const { error } = await supabase
    .from('bookings')
    .update(
      approve
        ? { status: 'cancelled', cancel_requested: false, cancel_requested_at: null }
        : { cancel_requested: false, cancel_requested_at: null },
    )
    .eq('id', id)
  if (error) {
    throw userError(
      'decideCancellation failed:',
      error,
      'Could not update the cancellation request. Please try again.',
    )
  }
}

/** Admin only: bookings with a pending cancellation request, newest
 *  first. Requires migration 006. */
export async function fetchCancellationRequests(): Promise<AdminBooking[]> {
  const { data, error } = await supabase
    .from('bookings')
    .select(
      '*, rooms(room_name, room_code, room_type), profiles!bookings_user_id_fkey(full_name)',
    )
    .eq('cancel_requested', true)
    .order('cancel_requested_at', { ascending: false })
  if (error) {
    throw userError(
      'fetchCancellationRequests failed:',
      error,
      'Could not load cancellation requests.',
    )
  }
  return ((data ?? []) as AdminBooking[]).map((b) => ({
    ...b,
    rooms: b.rooms ? { ...b.rooms, room_name: cleanRoomName(b.rooms.room_name) } : null,
  }))
}
