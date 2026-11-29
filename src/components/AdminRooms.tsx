import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  createRoom,
  fetchAllRooms,
  removeRoomImage,
  setRoomActive,
  updateRoom,
  updateRoomImage,
  uploadRoomImage,
  ROOM_IMAGE_MAX_BYTES,
  ROOM_IMAGE_TYPES,
} from '../lib/bookings'
import type { Room, RoomType } from '../lib/types'
import { cleanCode, cleanRoomName } from '../lib/rooms'
import { ConfirmModal } from './ConfirmModal'

const TYPE_LABELS: Record<RoomType, string> = {
  classroom: 'Classroom',
  lab: 'Lab',
  seminar_room: 'Seminar room',
}

const TYPE_OPTIONS: { value: RoomType; label: string }[] = [
  { value: 'classroom', label: 'Classroom' },
  { value: 'lab', label: 'Lab' },
  { value: 'seminar_room', label: 'Seminar room' },
]

interface FormState {
  room_code: string
  room_name: string
  room_type: RoomType
  capacity: string
  building: string
  floor: string
  equipment: string
}

const EMPTY_FORM: FormState = {
  room_code: '',
  room_name: '',
  room_type: 'classroom',
  capacity: '',
  building: '',
  floor: '',
  equipment: '',
}

function toForm(room: Room): FormState {
  return {
    room_code: room.room_code,
    room_name: room.room_name,
    room_type: room.room_type,
    capacity: String(room.capacity),
    building: room.building ?? '',
    floor: room.floor ?? '',
    equipment: room.equipment.join(', '),
  }
}

export function AdminRooms() {
  const [rooms, setRooms] = useState<Room[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [actingId, setActingId] = useState<string | null>(null)
  const [confirmDeactivate, setConfirmDeactivate] = useState<Room | null>(null)
  const [search, setSearch] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [removeImage, setRemoveImage] = useState(false)
  const [editingImage, setEditingImage] = useState<string | null>(null)
  const [fileKey, setFileKey] = useState(0)
  const formRef = useRef<HTMLDivElement>(null)
  const codeInputRef = useRef<HTMLInputElement>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setRooms(await fetchAllRooms())
      setError(null)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not load rooms.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  function resetImageState() {
    setImagePreview((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return null
    })
    setImageFile(null)
    setRemoveImage(false)
    setEditingImage(null)
    // Bump the key so the file input itself is cleared too.
    setFileKey((k) => k + 1)
  }

  function startEdit(room: Room) {
    setForm(toForm(room))
    setEditingId(room.id)
    setFormError(null)
    setSuccess(null)
    resetImageState()
    setEditingImage(room.image_url ?? null)
  }

  function cancelEdit() {
    setForm(EMPTY_FORM)
    setEditingId(null)
    setFormError(null)
    resetImageState()
  }

  /** Validate a picked photo (JPEG/PNG/WebP, max 5 MB) and preview it. */
  function onFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null
    if (!file) {
      resetImageState()
      return
    }
    if (!ROOM_IMAGE_TYPES.includes(file.type)) {
      setFormError('The room photo must be a JPEG, PNG or WebP image.')
      setFileKey((k) => k + 1)
      return
    }
    if (file.size > ROOM_IMAGE_MAX_BYTES) {
      setFormError('The room photo must be 5 MB or smaller.')
      setFileKey((k) => k + 1)
      return
    }
    setFormError(null)
    setRemoveImage(false)
    setImagePreview((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return URL.createObjectURL(file)
    })
    setImageFile(file)
  }

  function clearImagePick() {
    setImagePreview((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return null
    })
    setImageFile(null)
    setFileKey((k) => k + 1)
  }

  /** Reset the form to Add mode and bring it into view. */
  function focusAddForm() {
    cancelEdit()
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    codeInputRef.current?.focus({ preventScroll: true })
  }

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (q === '') return rooms
    return rooms.filter(
      (r) =>
        r.room_name.toLowerCase().includes(q) ||
        r.room_code.toLowerCase().includes(q),
    )
  }, [rooms, search])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setFormError(null)
    setSuccess(null)
    const code = form.room_code.trim().toUpperCase()
    const name = form.room_name.trim()
    const capacity = Number(form.capacity)
    if (!editingId && !code) {
      setFormError('Room code is required.')
      return
    }
    if (!name) {
      setFormError('Room name is required.')
      return
    }
    if (!Number.isInteger(capacity) || capacity <= 0) {
      setFormError('Capacity must be a whole number greater than 0.')
      return
    }
    // Duplicate guard, checked against the rooms already loaded here.
    // The live database still carries the old "DEMO - " prefixes in room
    // codes and names, so both sides are compared raw AND display-cleaned
    // (case-insensitive, trimmed): adding code "101" or "DEMO-101", or
    // name "Classroom 101", is blocked because "DEMO - Classroom 101" /
    // DEMO-101 already exists. The database unique constraints stay as
    // the backstop for anything that slips past this check.
    const normCode = cleanCode(code).toLowerCase()
    const normName = cleanRoomName(name).toLowerCase()
    if (
      !editingId &&
      rooms.some((r) => cleanCode(r.room_code).toLowerCase() === normCode)
    ) {
      setFormError('A room with this code already exists.')
      return
    }
    if (
      rooms.some(
        (r) =>
          r.id !== editingId &&
          cleanRoomName(r.room_name).toLowerCase() === normName,
      )
    ) {
      setFormError('A room with this name already exists.')
      return
    }
    const equipment = form.equipment
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0)
    const building = form.building.trim() || null
    const floor = form.floor.trim() || null
    setSaving(true)
    try {
      let saved: Room
      if (editingId) {
        saved = await updateRoom(editingId, {
          room_name: name,
          room_type: form.room_type,
          capacity,
          building,
          floor,
          equipment,
        })
      } else {
        saved = await createRoom({
          room_code: code,
          room_name: name,
          room_type: form.room_type,
          capacity,
          building,
          floor,
          equipment,
        })
      }
      // Optional photo, handled AFTER the room exists so a failed upload
      // never loses the room. If migration 004 (bucket / image_url
      // column) is not applied yet, this step fails and the room is still
      // saved — the admin just gets the warning below.
      let imageWarning: string | null = null
      if (editingId && removeImage && !imageFile) {
        let removed = false
        try {
          await updateRoomImage(editingId, null)
          removed = true
        } catch {
          imageWarning = 'but the image could not be removed'
        }
        // Best-effort: delete the old file from Storage too. Only after
        // the column was cleared, so a failed column update never leaves
        // a room pointing at a deleted file. A failed delete never
        // blocks the room update.
        if (removed) {
          await removeRoomImage(editingImage)
        }
      } else if (imageFile) {
        try {
          const url = await uploadRoomImage(saved.id, imageFile)
          await updateRoomImage(saved.id, url)
          // Best-effort: delete the replaced file from Storage.
          if (editingId) {
            await removeRoomImage(editingImage)
          }
        } catch {
          imageWarning = 'but the image could not be uploaded'
        }
      }
      setSuccess(
        imageWarning
          ? `Room ${name} ${editingId ? 'updated' : 'added'}, ${imageWarning}.`
          : `Room ${name} ${editingId ? 'updated' : 'added'}.`,
      )
      setForm(EMPTY_FORM)
      setEditingId(null)
      resetImageState()
      await load()
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Could not save the room.')
    } finally {
      setSaving(false)
    }
  }

  async function onToggleActive(room: Room, isActive: boolean) {
    setActingId(room.id)
    setError(null)
    setSuccess(null)
    try {
      await setRoomActive(room.id, isActive)
      setConfirmDeactivate(null)
      setSuccess(
        isActive
          ? `Room ${room.room_name} reactivated — students can book it again.`
          : `Room ${room.room_name} deactivated — no new bookings can be made for it. Existing bookings are unchanged.`,
      )
      await load()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not update the room.')
    } finally {
      setActingId(null)
    }
  }

  return (
    <div>
      <p>
        Add rooms, edit their details, or take a room offline. Deactivating
        a room blocks new bookings for it — existing bookings are not
        changed or cancelled.
      </p>

      {error && (
        <div className="alert alert-error" role="alert">{error}</div>
      )}
      {success && (
        <div className="alert alert-success" role="status">{success}</div>
      )}

      <div className="admin-rooms-grid">
        <div className="admin-rooms-form" ref={formRef}>
          <div className="card">
            <h2>{editingId ? 'Edit room' : 'Add a room'}</h2>
            <form className="form" onSubmit={onSubmit}>
              {formError && (
                <div className="alert alert-error" role="alert">{formError}</div>
              )}
              <div className="form-row">
                <div className="field">
                  <label htmlFor="room-code">Room code</label>
                  <input
                    id="room-code"
                    type="text"
                    ref={codeInputRef}
                    value={form.room_code}
                    onChange={(e) => setForm((prev) => ({ ...prev, room_code: e.target.value }))}
                    placeholder="e.g. LAB-3"
                    maxLength={20}
                    disabled={editingId !== null}
                    required={!editingId}
                  />
                  {editingId !== null && (
                    <span className="hint">The room code cannot be changed.</span>
                  )}
                </div>
                <div className="field">
                  <label htmlFor="room-name">Room name</label>
                  <input
                    id="room-name"
                    type="text"
                    value={form.room_name}
                    onChange={(e) => setForm((prev) => ({ ...prev, room_name: e.target.value }))}
                    placeholder="e.g. Computer Lab 3"
                    maxLength={100}
                    required
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="field">
                  <label htmlFor="room-type">Type</label>
                  <select
                    id="room-type"
                    value={form.room_type}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, room_type: e.target.value as RoomType }))
                    }
                  >
                    {TYPE_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="room-capacity">Capacity</label>
                  <input
                    id="room-capacity"
                    type="number"
                    min={1}
                    step={1}
                    value={form.capacity}
                    onChange={(e) => setForm((prev) => ({ ...prev, capacity: e.target.value }))}
                    placeholder="e.g. 30"
                    required
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="field">
                  <label htmlFor="room-building">Building (optional)</label>
                  <input
                    id="room-building"
                    type="text"
                    value={form.building}
                    onChange={(e) => setForm((prev) => ({ ...prev, building: e.target.value }))}
                    maxLength={100}
                  />
                </div>
                <div className="field">
                  <label htmlFor="room-floor">Floor (optional)</label>
                  <input
                    id="room-floor"
                    type="text"
                    value={form.floor}
                    onChange={(e) => setForm((prev) => ({ ...prev, floor: e.target.value }))}
                    maxLength={20}
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="room-equipment">Equipment (optional, comma-separated)</label>
                <input
                  id="room-equipment"
                  type="text"
                  value={form.equipment}
                  onChange={(e) => setForm((prev) => ({ ...prev, equipment: e.target.value }))}
                  placeholder="e.g. Projector, Whiteboard"
                  maxLength={500}
                />
              </div>
              <div className="field">
                <label htmlFor="room-image">Room photo (optional)</label>
                {editingId && editingImage && !imageFile && !removeImage && (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                    <img
                      src={editingImage}
                      alt="Current room photo"
                      style={{ width: 120, height: 80, objectFit: 'cover', borderRadius: 8 }}
                    />
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setRemoveImage(true)}
                    >
                      Remove image
                    </button>
                  </div>
                )}
                {editingId && removeImage && !imageFile && (
                  <p className="hint" style={{ marginBottom: 8 }}>
                    The current photo will be removed when you save.
                  </p>
                )}
                <input
                  key={fileKey}
                  id="room-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={onFileChange}
                />
                <span className="hint">
                  Optional — JPEG, PNG or WebP, up to 5 MB. If no photo is
                  added, the usual room photo is used.
                </span>
                {imagePreview && (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8 }}>
                    <img
                      src={imagePreview}
                      alt="Chosen room photo preview"
                      style={{ width: 120, height: 80, objectFit: 'cover', borderRadius: 8 }}
                    />
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={clearImagePick}
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add room'}
                </button>
                {editingId && (
                  <button type="button" className="btn btn-outline" onClick={cancelEdit} disabled={saving}>
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
        <div className="admin-rooms-list">
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginBottom: 16 }}>
            <div className="field" style={{ flex: 1, marginBottom: 0 }}>
              <label htmlFor="admin-room-search">Search rooms</label>
              <input
                id="admin-room-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by room code or name"
                maxLength={100}
              />
            </div>
            <button type="button" className="btn btn-primary" onClick={focusAddForm}>
              Add room
            </button>
          </div>
          {loading && <p className="loading">Loading rooms…</p>}
          {!loading && rooms.length === 0 && (
            <div className="empty">No rooms yet.</div>
          )}
          {!loading && rooms.length > 0 && shown.length === 0 && (
            <div className="empty">No rooms match your search.</div>
          )}
          {!loading && shown.length > 0 && (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Room</th>
                    <th>Type</th>
                    <th>Capacity</th>
                    <th>Building / floor</th>
                    <th>Equipment</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((room) => (
                    <tr key={room.id}>
                      <td>{room.room_code}</td>
                      <td>{room.room_name}</td>
                      <td>{TYPE_LABELS[room.room_type]}</td>
                      <td>{room.capacity}</td>
                      <td>
                        {[room.building, room.floor].filter(Boolean).join(', ') || '—'}
                      </td>
                      <td>{room.equipment.join(', ') || '—'}</td>
                      <td>
                        {room.is_active ? (
                          'Active'
                        ) : (
                          <span style={{ color: 'var(--muted)' }}>Inactive</span>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => startEdit(room)}
                          >
                            Edit
                          </button>
                          {room.is_active ? (
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              disabled={actingId === room.id}
                              onClick={() => setConfirmDeactivate(room)}
                            >
                              Deactivate
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={actingId === room.id}
                              onClick={() => void onToggleActive(room, true)}
                            >
                              Reactivate
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {confirmDeactivate && (
        <ConfirmModal
          title="Deactivate this room?"
          confirmLabel="Deactivate room"
          confirmClass="btn-danger"
          busy={actingId === confirmDeactivate.id}
          onConfirm={() => void onToggleActive(confirmDeactivate, false)}
          onClose={() => setConfirmDeactivate(null)}
        >
          <p>
            <strong>{confirmDeactivate.room_name}</strong> will stop accepting
            new bookings.
          </p>
          <p>
            Existing bookings for this room are not changed or cancelled —
            pending requests stay reviewable.
          </p>
        </ConfirmModal>
      )}
    </div>
  )
}
