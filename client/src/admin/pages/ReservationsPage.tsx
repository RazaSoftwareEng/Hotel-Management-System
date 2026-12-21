import { useState, type FormEvent } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { CalendarPlus, Crown, LogIn, LogOut, Pencil, Check, XCircle } from 'lucide-react';
import {
  addDaysIso,
  BOOKING_TRANSITIONS,
  channels,
  nightsBetween,
  reservationInput,
  reservationUpdate,
  todayIso,
  type BookingStatus,
  type Channel,
  type Reservation,
} from '@hotel/shared';
import { Alert, Badge, Field, Modal, Pager } from '../../components/ui';
import { errorInfo, validate, type FieldErrors } from '../../lib/forms';
import { longDate, money, shortDate } from '../../lib/money';
import { guests as guestsApi, reservations } from '../../lib/services/hms';
import { Chips, EmptyState, PageHeader, SearchBox, TableSkeleton, initials, useAction, useConfirm } from '../kit';
import { useAuth } from '../auth';

type Filter = 'ALL' | 'ARRIVALS' | 'DEPARTURES' | 'IN_HOUSE' | BookingStatus;

export function ReservationsPage() {
  const [filter, setFilter] = useState<Filter>('ALL');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Reservation | 'new' | null>(null);
  const [viewing, setViewing] = useState<Reservation | null>(null);

  const query = { q, page, status: filter === 'ALL' ? undefined : filter };
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'reservations', query],
    queryFn: () => reservations.list(query),
    placeholderData: keepPreviousData,
  });
  const c = data?.counts ?? {};

  return (
    <>
      <PageHeader
        title="Reservations"
        subtitle={`${c.IN_HOUSE ?? 0} in house · ${c.ARRIVALS ?? 0} arriving today · ${c.PENDING ?? 0} awaiting confirmation`}
        actions={
          <button className="btn btn--primary" onClick={() => setEditing('new')}>
            <CalendarPlus size={18} /> New reservation
          </button>
        }
      />

      <div className="card card--flush">
        <div className="toolbar">
          <Chips<Filter>
            value={filter}
            onChange={(v) => {
              setFilter(v);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'All', count: c.ALL },
              { value: 'ARRIVALS', label: 'Arrivals today', count: c.ARRIVALS },
              { value: 'DEPARTURES', label: 'Departures today', count: c.DEPARTURES },
              { value: 'IN_HOUSE', label: 'In house', count: c.IN_HOUSE },
              { value: 'PENDING', label: 'Pending', count: c.PENDING },
              { value: 'CONFIRMED', label: 'Confirmed', count: c.CONFIRMED },
              { value: 'CHECKED_OUT', label: 'Checked out', count: c.CHECKED_OUT },
              { value: 'CANCELLED', label: 'Cancelled', count: c.CANCELLED },
            ]}
          />
          <SearchBox
            value={q}
            onChange={(v) => {
              setQ(v);
              setPage(1);
            }}
            placeholder="Search guest, reference or room"
          />
        </div>

        {isLoading ? (
          <TableSkeleton />
        ) : !data || data.items.length === 0 ? (
          <EmptyState title="No reservations found" text="Try another filter or search term." />
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Guest</th>
                    <th>Room</th>
                    <th>Stay</th>
                    <th>Channel</th>
                    <th className="num">Amount</th>
                    <th>Status</th>
                    <th className="actions-col">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((r) => (
                    <tr key={r.id} className="row-link" onClick={() => setViewing(r)}>
                      <td>
                        <GuestCell r={r} />
                      </td>
                      <td className="nowrap">
                        <b>{r.room.number}</b>
                        <small className="cell-sub">{r.room.roomTypeName}</small>
                      </td>
                      <td className="nowrap">
                        {shortDate(r.checkIn)} – {shortDate(r.checkOut)}
                        <small className="cell-sub">
                          {r.nights} night{r.nights > 1 ? 's' : ''} · {r.adults + r.children} guest{r.adults + r.children > 1 ? 's' : ''}
                        </small>
                      </td>
                      <td className="nowrap">{r.channel}</td>
                      <td className="num nowrap">
                        {money(r.totalCents)}
                        <PaidHint r={r} />
                      </td>
                      <td>
                        <Badge value={r.status} />
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <RowActions r={r} onEdit={() => setEditing(r)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card__foot">
              <span className="muted small">
                Showing {(data.page - 1) * data.pageSize + 1}–{Math.min(data.page * data.pageSize, data.total)} of {data.total}
              </span>
              <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
            </div>
          </>
        )}
      </div>

      <Modal open={editing !== null} title={editing === 'new' ? 'New reservation' : `Edit ${editing?.reference ?? ''}`} onClose={() => setEditing(null)} size="lg">
        {editing !== null && <ReservationForm reservation={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Modal>
      <Modal open={viewing !== null} title={viewing?.reference ?? ''} onClose={() => setViewing(null)}>
        {viewing && (
          <ReservationDetail
            id={viewing.id}
            onEdit={(r) => {
              setViewing(null);
              setEditing(r);
            }}
          />
        )}
      </Modal>
    </>
  );
}

function GuestCell({ r }: { r: Reservation }) {
  return (
    <span className="cell-person">
      <span className="avatar avatar--sm">{initials(r.guest.name)}</span>
      <span>
        <span className="cell-name">
          {r.guest.name}
          {r.guest.vip && <Crown size={14} className="vip" aria-label="VIP" />}
        </span>
        <small className="mono muted">{r.reference}</small>
      </span>
    </span>
  );
}

function PaidHint({ r }: { r: Reservation }) {
  if (r.status === 'CANCELLED') return <small className="cell-sub">—</small>;
  if (r.paidCents <= 0) return <small className="cell-sub text-warn">Unpaid</small>;
  if (r.paidCents >= r.totalCents) return <small className="cell-sub text-ok">Paid</small>;
  return <small className="cell-sub">Deposit {money(r.paidCents, { whole: true })}</small>;
}

/** The next sensible action for a reservation, plus edit/cancel. */
function RowActions({ r, onEdit }: { r: Reservation; onEdit: () => void }) {
  const { can } = useAuth();
  const confirm = useConfirm();
  const act = useAction(
    ({ status }: { status: BookingStatus }) => reservations.setStatus(r.id, status),
    (_res, { status }) =>
      ({ CONFIRMED: `${r.reference} confirmed`, CHECKED_IN: `${r.guest.name} checked in to room ${r.room.number}`, CHECKED_OUT: `${r.guest.name} checked out. Room ${r.room.number} sent to housekeeping`, CANCELLED: `${r.reference} cancelled`, PENDING: '' })[status],
  );
  const next = BOOKING_TRANSITIONS[r.status];
  const today = todayIso();
  const open = r.status !== 'CHECKED_OUT' && r.status !== 'CANCELLED';

  return (
    <div className="row-actions">
      {next.includes('CONFIRMED') && (
        <button className="btn btn--sm" disabled={act.isPending} onClick={() => act.mutate({ status: 'CONFIRMED' })}>
          <Check size={15} /> Confirm
        </button>
      )}
      {next.includes('CHECKED_IN') && r.checkIn <= today && (
        <button className="btn btn--sm btn--primary" disabled={act.isPending} onClick={() => act.mutate({ status: 'CHECKED_IN' })}>
          <LogIn size={15} /> Check in
        </button>
      )}
      {next.includes('CHECKED_OUT') && (
        <button className="btn btn--sm btn--primary" disabled={act.isPending} onClick={() => act.mutate({ status: 'CHECKED_OUT' })}>
          <LogOut size={15} /> Check out
        </button>
      )}
      {open && can('reservations.update') && (
        <button className="icon-btn icon-btn--sm" onClick={onEdit} aria-label={`Edit ${r.reference}`} title="Edit">
          <Pencil size={15} />
        </button>
      )}
      {next.includes('CANCELLED') && can('reservations.cancel') && (
        <button
          className="icon-btn icon-btn--sm icon-btn--danger"
          aria-label={`Cancel ${r.reference}`}
          title="Cancel reservation"
          onClick={async () => {
            if (await confirm({ title: 'Cancel reservation?', text: `${r.reference} for ${r.guest.name} will be cancelled and room ${r.room.number} released.`, confirmLabel: 'Cancel reservation', danger: true }))
              act.mutate({ status: 'CANCELLED' });
          }}
        >
          <XCircle size={15} />
        </button>
      )}
    </div>
  );
}

function ReservationDetail({ id, onEdit }: { id: string; onEdit: (r: Reservation) => void }) {
  const { data: r } = useQuery({ queryKey: ['admin', 'reservations', 'one', id], queryFn: () => reservations.get(id) });
  if (!r) return <div className="skeleton" style={{ height: 260 }} />;
  const balance = Math.max(0, r.totalCents - r.paidCents);
  return (
    <div className="detail">
      <div className="detail__head">
        <GuestCell r={r} />
        <Badge value={r.status} />
      </div>
      <dl className="dl">
        <dt>Room</dt>
        <dd>
          {r.room.number} · {r.room.roomTypeName}
        </dd>
        <dt>Check-in</dt>
        <dd>{longDate(r.checkIn)}</dd>
        <dt>Check-out</dt>
        <dd>
          {longDate(r.checkOut)} ({r.nights} night{r.nights > 1 ? 's' : ''})
        </dd>
        <dt>Guests</dt>
        <dd>
          {r.adults} adult{r.adults > 1 ? 's' : ''}
          {r.children ? `, ${r.children} child${r.children > 1 ? 'ren' : ''}` : ''}
        </dd>
        <dt>Channel</dt>
        <dd>{r.channel}</dd>
        <dt>Contact</dt>
        <dd>
          {r.guest.email}
          <br />
          {r.guest.phone}
        </dd>
        <dt>Rate</dt>
        <dd>{money(r.rateCents)} / night</dd>
        <dt>Room total</dt>
        <dd>
          <b>{money(r.totalCents)}</b> <span className="muted small">(before tax)</span>
        </dd>
        <dt>Paid</dt>
        <dd>
          {money(r.paidCents)}
          {balance > 0 && r.status !== 'CANCELLED' && <span className="muted small"> · see Billing for balance incl. tax</span>}
        </dd>
        {r.notes && (
          <>
            <dt>Notes</dt>
            <dd>{r.notes}</dd>
          </>
        )}
      </dl>
      <div className="actions">
        <RowActions r={r} onEdit={() => onEdit(r)} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Create / edit form                                                  */
/* ------------------------------------------------------------------ */

function ReservationForm({ reservation, onDone }: { reservation: Reservation | null; onDone: () => void }) {
  const today = todayIso();
  const editing = !!reservation;
  const inHouse = reservation?.status === 'CHECKED_IN';
  const [form, setForm] = useState({
    checkIn: reservation?.checkIn ?? today,
    checkOut: reservation?.checkOut ?? addDaysIso(today, 2),
    adults: reservation?.adults ?? 2,
    children: reservation?.children ?? 0,
    roomId: reservation?.room.id ?? '',
    channel: (reservation?.channel ?? 'Phone') as Channel,
    status: 'CONFIRMED' as 'PENDING' | 'CONFIRMED',
    notes: reservation?.notes ?? '',
  });
  const [guestMode, setGuestMode] = useState<'existing' | 'new'>('existing');
  const [guestQuery, setGuestQuery] = useState('');
  const [guestId, setGuestId] = useState('');
  const [newGuest, setNewGuest] = useState({ firstName: '', lastName: '', email: '', phone: '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState('');
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const nights = nightsBetween(form.checkIn, form.checkOut);
  const party = form.adults + form.children;
  const rooms = useQuery({
    queryKey: ['admin', 'available', form.checkIn, form.checkOut, party, reservation?.id],
    queryFn: () => reservations.availableRooms(form.checkIn, form.checkOut, party, reservation?.id),
    enabled: nights > 0,
  });
  const guestResults = useQuery({
    queryKey: ['admin', 'guest-search', guestQuery],
    queryFn: () => guestsApi.search(guestQuery),
    enabled: !editing && guestMode === 'existing',
  });
  const chosenRoom = rooms.data?.find((r) => r.id === form.roomId);
  const roomStillValid = !form.roomId || !!chosenRoom;

  const save = useAction(
    async () => {
      if (reservation) {
        const r = validate(reservationUpdate, { roomId: form.roomId, checkIn: form.checkIn, checkOut: form.checkOut, adults: form.adults, children: form.children, channel: form.channel, notes: form.notes });
        if (!r.ok) throw Object.assign(new Error('Please fix the highlighted fields'), { fields: r.errors });
        return reservations.update(reservation.id, r.data);
      }
      const r = validate(reservationInput, {
        ...form,
        ...(guestMode === 'existing' ? { guestId: guestId || undefined } : { guest: newGuest }),
      });
      if (!r.ok) throw Object.assign(new Error('Please fix the highlighted fields'), { fields: r.errors });
      return reservations.create(r.data);
    },
    (r) => (reservation ? `${r.reference} updated` : `Reservation ${r.reference} created for ${r.guest.name}`),
  );

  function submit(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    setMessage('');
    save.mutate(undefined, {
      onSuccess: onDone,
      onError: (err) => {
        setErrors((err as { fields?: FieldErrors }).fields ?? errorInfo(err).fields);
        setMessage(errorInfo(err).message);
      },
    });
  }

  return (
    <form className="form res-form" onSubmit={submit} noValidate>
      {message && <Alert>{message}</Alert>}

      <section className="form-section">
        <h3>Stay</h3>
        <div className="grid-4">
          <Field label="Check-in" error={errors.checkIn}>
            <input type="date" value={form.checkIn} disabled={inHouse} onChange={(e) => {
              const v = e.target.value;
              setForm((f) => ({ ...f, checkIn: v, checkOut: v >= f.checkOut ? addDaysIso(v, 1) : f.checkOut }));
            }} />
          </Field>
          <Field label="Check-out" error={errors.checkOut}>
            <input type="date" value={form.checkOut} min={addDaysIso(form.checkIn, 1)} onChange={(e) => set('checkOut', e.target.value)} />
          </Field>
          <Field label="Adults" error={errors.adults}>
            <input type="number" min={1} max={10} value={form.adults} onChange={(e) => set('adults', Number(e.target.value))} />
          </Field>
          <Field label="Children" error={errors.children}>
            <input type="number" min={0} max={10} value={form.children} onChange={(e) => set('children', Number(e.target.value))} />
          </Field>
        </div>
      </section>

      <section className="form-section">
        <h3>Room</h3>
        <Field
          label={rooms.data ? `Available rooms (${rooms.data.length})` : 'Available rooms'}
          error={errors.roomId ?? (!roomStillValid ? 'This room is not free for the new dates or party size' : undefined)}
          hint="Only rooms that are free for these dates and fit the party are listed."
        >
          <select value={form.roomId} disabled={inHouse} onChange={(e) => set('roomId', e.target.value)}>
            <option value="">{rooms.isFetching ? 'Checking availability…' : 'Choose a room'}</option>
            {inHouse && reservation && <option value={reservation.room.id}>{reservation.room.number} · {reservation.room.roomTypeName}</option>}
            {rooms.data?.map((r) => (
              <option key={r.id} value={r.id}>
                {r.number} · {r.roomTypeName} · {money(r.priceCents, { whole: true })}/night · sleeps {r.capacity}
              </option>
            ))}
          </select>
        </Field>
      </section>

      {!editing && (
        <section className="form-section">
          <h3>Guest</h3>
          <div className="seg-control" role="group" aria-label="Guest">
            <button type="button" aria-pressed={guestMode === 'existing'} onClick={() => setGuestMode('existing')}>
              Existing guest
            </button>
            <button type="button" aria-pressed={guestMode === 'new'} onClick={() => setGuestMode('new')}>
              New guest
            </button>
          </div>
          {guestMode === 'existing' ? (
            <div className="picker">
              <SearchBox value={guestQuery} onChange={setGuestQuery} placeholder="Search by name, email or phone" />
              <ul className="picker__list" role="listbox" aria-label="Guests">
                {guestResults.data?.map((g) => (
                  <li key={g.id}>
                    <label className={guestId === g.id ? 'is-selected' : ''}>
                      <input type="radio" name="guest" checked={guestId === g.id} onChange={() => setGuestId(g.id)} />
                      <span className="avatar avatar--sm">{initials(g.name)}</span>
                      <span>
                        <b>
                          {g.name} {g.vip && <Crown size={13} className="vip" aria-label="VIP" />}
                        </b>
                        <small className="muted">{g.email}</small>
                      </span>
                    </label>
                  </li>
                ))}
                {guestResults.data?.length === 0 && <li className="muted small picker__empty">No guests match. Switch to “New guest”.</li>}
              </ul>
              {errors.guestId && <span className="field__error">{errors.guestId}</span>}
            </div>
          ) : (
            <div className="grid-2">
              <Field label="First name" error={errors['guest.firstName']}>
                <input value={newGuest.firstName} onChange={(e) => setNewGuest({ ...newGuest, firstName: e.target.value })} />
              </Field>
              <Field label="Last name" error={errors['guest.lastName']}>
                <input value={newGuest.lastName} onChange={(e) => setNewGuest({ ...newGuest, lastName: e.target.value })} />
              </Field>
              <Field label="Email" error={errors['guest.email']}>
                <input type="email" value={newGuest.email} onChange={(e) => setNewGuest({ ...newGuest, email: e.target.value })} />
              </Field>
              <Field label="Phone" error={errors['guest.phone']}>
                <input type="tel" value={newGuest.phone} onChange={(e) => setNewGuest({ ...newGuest, phone: e.target.value })} />
              </Field>
            </div>
          )}
        </section>
      )}

      <section className="form-section">
        <h3>Details</h3>
        <div className="grid-2">
          <Field label="Channel" error={errors.channel}>
            <select value={form.channel} onChange={(e) => set('channel', e.target.value as Channel)}>
              {channels.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          {!editing && (
            <Field label="Status" error={errors.status}>
              <select value={form.status} onChange={(e) => set('status', e.target.value as 'PENDING' | 'CONFIRMED')}>
                <option value="CONFIRMED">Confirmed</option>
                <option value="PENDING">Pending</option>
              </select>
            </Field>
          )}
        </div>
        <Field label="Notes" error={errors.notes}>
          <textarea rows={2} value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Special requests, arrival time…" />
        </Field>
      </section>

      <div className="summary-bar">
        <div>
          <span className="muted small">Total for {nights > 0 ? nights : 0} night{nights === 1 ? '' : 's'}</span>
          <b>{chosenRoom ? money(chosenRoom.priceCents * Math.max(0, nights)) : '—'}</b>
        </div>
        <div className="actions">
          <button type="button" className="btn" onClick={onDone}>
            Cancel
          </button>
          <button className="btn btn--primary" type="submit" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : editing ? 'Save changes' : 'Create reservation'}
          </button>
        </div>
      </div>
    </form>
  );
}
