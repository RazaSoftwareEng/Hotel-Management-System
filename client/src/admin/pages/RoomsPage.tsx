import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BedDouble, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { roomFields, roomStatuses, roomTypeFields, type RoomStatus, type RoomView } from '@hotel/shared';
import { Alert, Badge, Field, Modal } from '../../components/ui';
import { errorInfo, labelOf, validate, type FieldErrors } from '../../lib/forms';
import { money, shortDate } from '../../lib/money';
import { rooms as roomsApi, roomTypes as typesApi } from '../../lib/services/hms';
import { useAuth } from '../auth';
import { Chips, EmptyState, PageHeader, SearchBox, useAction, useConfirm } from '../kit';

type RoomType = Awaited<ReturnType<typeof typesApi.list>>[number];

export function RoomsPage() {
  const { can } = useAuth();
  const canManage = can('rooms.manage');
  const [tab, setTab] = useState<'rooms' | 'types'>('rooms');
  const [editingRoom, setEditingRoom] = useState<RoomView | 'new' | null>(null);
  const [editingType, setEditingType] = useState<RoomType | 'new' | null>(null);

  return (
    <>
      <PageHeader
        title="Rooms"
        subtitle="Live room status, occupancy and room types"
        actions={
          canManage && (
            <button className="btn btn--primary" onClick={() => (tab === 'rooms' ? setEditingRoom('new') : setEditingType('new'))}>
              <Plus size={18} /> {tab === 'rooms' ? 'Add room' : 'Add room type'}
            </button>
          )
        }
      />
      <div className="tabs-line" role="tablist">
        <button role="tab" aria-selected={tab === 'rooms'} onClick={() => setTab('rooms')}>
          Rooms
        </button>
        <button role="tab" aria-selected={tab === 'types'} onClick={() => setTab('types')}>
          Room types &amp; rates
        </button>
      </div>
      {tab === 'rooms' ? <RoomBoard canManage={canManage} onEdit={setEditingRoom} /> : <TypeList canManage={canManage} onEdit={setEditingType} />}

      <Modal open={editingRoom !== null} title={editingRoom === 'new' ? 'Add room' : `Edit room ${editingRoom?.number ?? ''}`} onClose={() => setEditingRoom(null)}>
        {editingRoom !== null && <RoomForm room={editingRoom === 'new' ? null : editingRoom} onDone={() => setEditingRoom(null)} />}
      </Modal>
      <Modal open={editingType !== null} title={editingType === 'new' ? 'Add room type' : `Edit ${editingType?.name ?? ''}`} onClose={() => setEditingType(null)}>
        {editingType !== null && <TypeForm type={editingType === 'new' ? null : editingType} onDone={() => setEditingType(null)} />}
      </Modal>
    </>
  );
}

/* ---------------- Rooms board ---------------- */

function RoomBoard({ canManage, onEdit }: { canManage: boolean; onEdit: (r: RoomView) => void }) {
  const { can } = useAuth();
  const canSetStatus = can('rooms.status');
  const [status, setStatus] = useState<RoomStatus | 'ALL'>('ALL');
  const [typeId, setTypeId] = useState('');
  const [floor, setFloor] = useState(0);
  const [q, setQ] = useState('');
  const all = useQuery({ queryKey: ['admin', 'rooms', 'all'], queryFn: () => roomsApi.list() });
  const types = useQuery({ queryKey: ['admin', 'room-types'], queryFn: typesApi.list });
  const confirm = useConfirm();
  const setRoomStatus = useAction(({ id, status }: { id: string; status: RoomStatus }) => roomsApi.setStatus(id, status), (_r, a) => `Room set to ${labelOf(a.status).toLowerCase()}`);
  const remove = useAction((id: string) => roomsApi.remove(id), 'Room deleted');

  const list = (all.data ?? []).filter(
    (r) =>
      (status === 'ALL' || r.status === status) &&
      (!typeId || r.roomType.id === typeId) &&
      (!floor || r.floor === floor) &&
      (!q || r.number.includes(q.trim()) || r.occupant?.guest.toLowerCase().includes(q.trim().toLowerCase())),
  );
  const count = (s: RoomStatus) => all.data?.filter((r) => r.status === s).length;
  const floors = [...new Set(all.data?.map((r) => r.floor))].sort((a, b) => a - b);

  return (
    <>
      <div className="toolbar toolbar--bare">
        <Chips<RoomStatus | 'ALL'>
          value={status}
          onChange={setStatus}
          options={[{ value: 'ALL', label: 'All', count: all.data?.length }, ...roomStatuses.map((s) => ({ value: s, label: labelOf(s), count: count(s) }))]}
        />
        <div className="toolbar__group">
          <select value={typeId} onChange={(e) => setTypeId(e.target.value)} aria-label="Room type">
            <option value="">All types</option>
            {types.data?.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <select value={floor} onChange={(e) => setFloor(Number(e.target.value))} aria-label="Floor">
            <option value={0}>All floors</option>
            {floors.map((f) => (
              <option key={f} value={f}>
                Floor {f}
              </option>
            ))}
          </select>
          <SearchBox value={q} onChange={setQ} placeholder="Room or guest" />
        </div>
      </div>

      {all.isLoading ? (
        <div className="room-grid">
          {Array.from({ length: 12 }, (_, i) => (
            <div key={i} className="skeleton" style={{ height: 170 }} />
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="card">
          <EmptyState title="No rooms match" text="Change the filters to see more rooms." />
        </div>
      ) : (
        <div className="room-grid">
          {list.map((r) => (
            <article key={r.id} className={`room-card room-card--${r.status.toLowerCase()}`}>
              <header>
                <b className="room-card__no">{r.number}</b>
                <Badge value={r.status} />
              </header>
              <span className="room-card__meta">
                {r.roomType.name} · Floor {r.floor}
              </span>
              <div className="room-card__body">
                {r.occupant ? (
                  <p>
                    <Users size={14} /> {r.occupant.guest}
                    <span className="muted small"> · until {shortDate(r.occupant.checkOut)}</span>
                  </p>
                ) : r.nextArrival ? (
                  <p className="muted small">
                    Next: {r.nextArrival.guest} · {shortDate(r.nextArrival.checkIn)}
                  </p>
                ) : (
                  <p className="muted small">No upcoming bookings</p>
                )}
                {r.notes && <p className="room-card__note">{r.notes}</p>}
              </div>
              <footer>
                <select
                  aria-label={`Status of room ${r.number}`}
                  value={r.status}
                  title={canSetStatus ? undefined : 'Only an admin can change room status by hand. Use Housekeeping tasks.'}
                  disabled={setRoomStatus.isPending || !canSetStatus}
                  onChange={(e) => setRoomStatus.mutate({ id: r.id, status: e.target.value as RoomStatus })}
                >
                  {roomStatuses.map((s) => (
                    <option key={s} value={s}>
                      {labelOf(s)}
                    </option>
                  ))}
                </select>
                {canManage && (
                  <>
                    <button className="icon-btn icon-btn--sm" onClick={() => onEdit(r)} aria-label={`Edit room ${r.number}`} title="Edit">
                      <Pencil size={15} />
                    </button>
                    <button
                      className="icon-btn icon-btn--sm icon-btn--danger"
                      aria-label={`Delete room ${r.number}`}
                      title="Delete"
                      onClick={async () => {
                        if (await confirm({ title: `Delete room ${r.number}?`, text: 'This cannot be undone. Rooms with booking history cannot be deleted.', confirmLabel: 'Delete room', danger: true }))
                          remove.mutate(r.id);
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </>
                )}
              </footer>
            </article>
          ))}
        </div>
      )}
    </>
  );
}

function RoomForm({ room, onDone }: { room: RoomView | null; onDone: () => void }) {
  const types = useQuery({ queryKey: ['admin', 'room-types'], queryFn: typesApi.list });
  const [form, setForm] = useState({
    number: room?.number ?? '',
    floor: room?.floor ?? 1,
    roomTypeId: room?.roomType.id ?? '',
    status: room?.status ?? ('AVAILABLE' as RoomStatus),
    notes: room?.notes ?? '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const save = useAction(async () => {
    const r = validate(roomFields, form);
    if (!r.ok) throw Object.assign(new Error('Please fix the highlighted fields'), { fields: r.errors });
    return room ? roomsApi.update(room.id, r.data) : roomsApi.create(r.data);
  }, room ? `Room ${form.number} updated` : `Room ${form.number} added`);

  function submit(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    save.mutate(undefined, { onSuccess: onDone, onError: (err) => setErrors((err as { fields?: FieldErrors }).fields ?? {}) });
  }
  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="grid-2">
        <Field label="Room number" error={errors.number}>
          <input value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} placeholder="e.g. 305" />
        </Field>
        <Field label="Floor" error={errors.floor}>
          <input type="number" value={form.floor} onChange={(e) => setForm({ ...form, floor: Number(e.target.value) })} />
        </Field>
        <Field label="Room type" error={errors.roomTypeId}>
          <select value={form.roomTypeId} onChange={(e) => setForm({ ...form, roomTypeId: e.target.value })}>
            <option value="">Choose a type</option>
            {types.data?.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Status" error={errors.status}>
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as RoomStatus })}>
            {roomStatuses.map((s) => (
              <option key={s} value={s}>
                {labelOf(s)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Notes" error={errors.notes}>
        <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
      </Field>
      <div className="actions">
        <button type="button" className="btn" onClick={onDone}>
          Cancel
        </button>
        <button className="btn btn--primary" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Save room'}
        </button>
      </div>
    </form>
  );
}

/* ---------------- Room types ---------------- */

function TypeList({ canManage, onEdit }: { canManage: boolean; onEdit: (t: RoomType) => void }) {
  const { data, isLoading } = useQuery({ queryKey: ['admin', 'room-types'], queryFn: typesApi.list });
  const confirm = useConfirm();
  const remove = useAction((id: string) => typesApi.remove(id), 'Room type deleted');
  if (isLoading) return <div className="skeleton" style={{ height: 300 }} />;
  return (
    <div className="type-grid">
      {data?.map((t) => (
        <article key={t.id} className="card type-card">
          <header className="card__head">
            <div>
              <h2>{t.name}</h2>
              <p className="muted small">
                {t.roomCount} room{t.roomCount === 1 ? '' : 's'} · sleeps {t.capacity}
              </p>
            </div>
            <span className="type-card__price">
              {money(t.priceCents, { whole: true })}
              <small>/night</small>
            </span>
          </header>
          <p className="muted small">{t.description}</p>
          <ul className="tags">
            {t.amenities.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
          {canManage && (
            <footer className="type-card__foot">
              <button className="btn btn--sm" onClick={() => onEdit(t)}>
                <Pencil size={15} /> Edit
              </button>
              <button
                className="btn btn--sm btn--danger"
                onClick={async () => {
                  if (await confirm({ title: `Delete ${t.name}?`, text: 'Only room types without rooms can be deleted.', confirmLabel: 'Delete', danger: true })) remove.mutate(t.id);
                }}
              >
                <Trash2 size={15} /> Delete
              </button>
            </footer>
          )}
        </article>
      ))}
      {data?.length === 0 && <EmptyState title="No room types yet" />}
      <div className="hint-card">
        <BedDouble size={18} /> Rates shown are the base nightly rate. New reservations use the rate at the time of booking.
      </div>
    </div>
  );
}

function TypeForm({ type, onDone }: { type: RoomType | null; onDone: () => void }) {
  const [form, setForm] = useState({
    name: type?.name ?? '',
    description: type?.description ?? '',
    price: type ? (type.priceCents / 100).toString() : '',
    capacity: type?.capacity ?? 2,
    amenities: type?.amenities.join(', ') ?? '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState('');
  const save = useAction(async () => {
    const price = Number(form.price);
    const r = validate(roomTypeFields, {
      name: form.name,
      description: form.description,
      priceCents: form.price.trim() && !Number.isNaN(price) ? Math.round(price * 100) : undefined,
      capacity: form.capacity,
      amenities: form.amenities.split(',').map((a) => a.trim()).filter(Boolean),
    });
    if (!r.ok) throw Object.assign(new Error('Please fix the highlighted fields'), { fields: r.errors });
    return type ? typesApi.update(type.id, r.data) : typesApi.create(r.data);
  }, type ? 'Room type updated' : 'Room type added');

  function submit(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    setMessage('');
    save.mutate(undefined, {
      onSuccess: onDone,
      onError: (err) => {
        setErrors((err as { fields?: FieldErrors }).fields ?? {});
        setMessage(errorInfo(err).message);
      },
    });
  }
  return (
    <form className="form" onSubmit={submit} noValidate>
      {message && !Object.keys(errors).length && <Alert>{message}</Alert>}
      <Field label="Name" error={errors.name}>
        <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </Field>
      <Field label="Description" error={errors.description}>
        <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      </Field>
      <div className="grid-2">
        <Field label="Price per night" error={errors.priceCents}>
          <input inputMode="decimal" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="e.g. 120" />
        </Field>
        <Field label="Sleeps" error={errors.capacity}>
          <input type="number" min={1} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} />
        </Field>
      </div>
      <Field label="Amenities" hint="Separate with commas" error={errors.amenities}>
        <input value={form.amenities} onChange={(e) => setForm({ ...form, amenities: e.target.value })} />
      </Field>
      <div className="actions">
        <button type="button" className="btn" onClick={onDone}>
          Cancel
        </button>
        <button className="btn btn--primary" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  );
}
