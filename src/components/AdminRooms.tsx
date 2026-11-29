import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  createRoom,
  fetchAllRooms,
  setRoomActive,
  updateRoom,
} from '../lib/bookings'
import type { Room, RoomType } from '../lib/types'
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

  function startEdit(room: Room) {
    setForm(toForm(room))
    setEditingId(room.id)
    setFormError(null)
    setSuccess(null)
  }

  function cancelEdit() {
    setForm(EMPTY_FORM)
    setEditingId(null)
    setFormError(null)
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
    const equipment = form.equipment
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0)
    const building = form.building.trim() || null
    const floor = form.floor.trim() || null
    setSaving(true)
    try {
      if (editingId) {
        await updateRoom(editingId, {
          room_name: name,
          room_type: form.room_type,
          capacity,
          building,
          floor,
          equipment,
        })
        setSuccess(`Room ${name} updated.`)
      } else {
        await createRoom({
          room_code: code,
          room_name: name,
          room_type: form.room_type,
          capacity,
          building,
          floor,
          equipment,
        })
        setSuccess(`Room ${name} added.`)
      }
      setForm(EMPTY_FORM)
      setEditingId(null)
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
