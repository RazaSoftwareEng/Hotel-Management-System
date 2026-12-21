import { useState, type FormEvent } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Crown, Mail, Pencil, Phone, UserPlus } from 'lucide-react';
import { guestFields, type GuestProfile } from '@hotel/shared';
import { Badge, Field, Modal, Pager } from '../../components/ui';
import { validate, type FieldErrors } from '../../lib/forms';
import { longDate, money, shortDate } from '../../lib/money';
import { guests } from '../../lib/services/hms';
import { Chips, EmptyState, PageHeader, SearchBox, TableSkeleton, Tile, initials, useAction } from '../kit';
import { useAuth } from '../auth';

export function GuestsPage() {
  const { can } = useAuth();
  const canEdit = can('guests.update');
  const [q, setQ] = useState('');
  const [vip, setVip] = useState<'all' | 'vip'>('all');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<GuestProfile | 'new' | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);

  const query = { q, vip: vip === 'vip', page };
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'guests', query],
    queryFn: () => guests.list(query),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="Guests"
        subtitle="Guest profiles, contact details and stay history"
        actions={
          <button className="btn btn--primary" onClick={() => setEditing('new')}>
            <UserPlus size={18} /> Add guest
          </button>
        }
      />
      <div className="card card--flush">
        <div className="toolbar">
          <Chips<'all' | 'vip'>
            value={vip}
            onChange={(v) => {
              setVip(v);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All guests' },
              { value: 'vip', label: 'VIP only' },
            ]}
          />
          <SearchBox
            value={q}
            onChange={(v) => {
              setQ(v);
              setPage(1);
            }}
            placeholder="Search name, email, phone or country"
          />
        </div>
        {isLoading ? (
          <TableSkeleton />
        ) : !data || data.items.length === 0 ? (
          <EmptyState title="No guests found" text="Try a different search." />
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Guest</th>
                    <th>Contact</th>
                    <th>Country</th>
                    <th className="num">Stays</th>
                    <th className="num">Total spent</th>
                    <th>Last stay</th>
                    <th className="actions-col">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((g) => (
                    <tr key={g.id} className="row-link" onClick={() => setViewing(g.id)}>
                      <td>
                        <span className="cell-person">
                          <span className="avatar avatar--sm">{initials(`${g.firstName} ${g.lastName}`)}</span>
                          <span className="cell-name">
                            {g.firstName} {g.lastName}
                            {g.vip && <Crown size={14} className="vip" aria-label="VIP" />}
                          </span>
                        </span>
                      </td>
                      <td className="nowrap">
                        {g.email}
                        <small className="cell-sub">{g.phone}</small>
                      </td>
                      <td>{g.nationality || '—'}</td>
                      <td className="num">{g.stays}</td>
                      <td className="num">{money(g.totalSpentCents, { whole: true })}</td>
                      <td className="nowrap">{g.lastStay ? shortDate(g.lastStay) : '—'}</td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className="row-actions">
                          {canEdit && <button className="icon-btn icon-btn--sm" onClick={() => setEditing(g)} aria-label={`Edit ${g.firstName} ${g.lastName}`} title="Edit">
                            <Pencil size={15} />
                          </button>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card__foot">
              <span className="muted small">{data.total} guests</span>
              <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
            </div>
          </>
        )}
      </div>

      <Modal open={editing !== null} title={editing === 'new' ? 'Add guest' : 'Edit guest'} onClose={() => setEditing(null)}>
        {editing !== null && <GuestForm guest={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Modal>
      <Modal open={viewing !== null} title="Guest profile" onClose={() => setViewing(null)} size="lg">
        {viewing && <GuestProfileView id={viewing} />}
      </Modal>
    </>
  );
}

function GuestProfileView({ id }: { id: string }) {
  const { data: g } = useQuery({ queryKey: ['admin', 'guests', 'one', id], queryFn: () => guests.get(id) });
  if (!g) return <div className="skeleton" style={{ height: 320 }} />;
  return (
    <div className="detail">
      <div className="profile-head">
        <span className="avatar avatar--lg">{initials(`${g.firstName} ${g.lastName}`)}</span>
        <div>
          <h2>
            {g.firstName} {g.lastName} {g.vip && <span className="badge badge--vip"><Crown size={12} /> VIP</span>}
          </h2>
          <p className="muted small profile-head__contact">
            <span>
              <Mail size={14} /> {g.email}
            </span>
            {g.phone && (
              <span>
                <Phone size={14} /> {g.phone}
              </span>
            )}
            {g.nationality && <span>{g.nationality}</span>}
          </p>
        </div>
      </div>
      <div className="tiles tiles--3">
        <Tile label="Stays" value={g.stays} />
        <Tile label="Total spent" value={money(g.totalSpentCents, { whole: true })} />
        <Tile label="Guest since" value={longDate(g.createdAt)} />
      </div>
      {g.notes && <p className="note-box">{g.notes}</p>}
      <h3>Reservations</h3>
      {g.reservations.length === 0 ? (
        <p className="muted">No reservations yet.</p>
      ) : (
        <ul className="history">
          {g.reservations.map((r) => (
            <li key={r.id}>
              <div>
                <b className="mono">{r.reference}</b>
                <span className="muted small">
                  Room {r.room.number} · {r.room.roomTypeName} · {shortDate(r.checkIn)} – {shortDate(r.checkOut)}
                </span>
              </div>
              <span className="history__amount">{money(r.totalCents, { whole: true })}</span>
              <Badge value={r.status} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function GuestForm({ guest, onDone }: { guest: GuestProfile | null; onDone: () => void }) {
  const [form, setForm] = useState({
    firstName: guest?.firstName ?? '',
    lastName: guest?.lastName ?? '',
    email: guest?.email ?? '',
    phone: guest?.phone ?? '',
    nationality: guest?.nationality ?? '',
    vip: guest?.vip ?? false,
    notes: guest?.notes ?? '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const save = useAction(async () => {
    const r = validate(guestFields, form);
    if (!r.ok) throw Object.assign(new Error('Please fix the highlighted fields'), { fields: r.errors });
    return guest ? guests.update(guest.id, r.data) : guests.create(r.data);
  }, guest ? 'Guest updated' : 'Guest added');

  function submit(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    save.mutate(undefined, { onSuccess: onDone, onError: (err) => setErrors((err as { fields?: FieldErrors }).fields ?? {}) });
  }
  const text = (k: 'firstName' | 'lastName' | 'email' | 'phone' | 'nationality' | 'notes') => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="grid-2">
        <Field label="First name" error={errors.firstName}>
          <input value={form.firstName} onChange={text('firstName')} />
        </Field>
        <Field label="Last name" error={errors.lastName}>
          <input value={form.lastName} onChange={text('lastName')} />
        </Field>
        <Field label="Email" error={errors.email}>
          <input type="email" value={form.email} onChange={text('email')} />
        </Field>
        <Field label="Phone" error={errors.phone}>
          <input type="tel" value={form.phone} onChange={text('phone')} />
        </Field>
        <Field label="Country" error={errors.nationality}>
          <input value={form.nationality} onChange={text('nationality')} />
        </Field>
        <div className="field field--center">
          <label className="checkbox">
            <input type="checkbox" checked={form.vip} onChange={(e) => setForm({ ...form, vip: e.target.checked })} /> VIP guest
          </label>
        </div>
      </div>
      <Field label="Notes & preferences" error={errors.notes}>
        <textarea rows={3} value={form.notes} onChange={text('notes')} placeholder="Allergies, room preferences, company…" />
      </Field>
      <div className="actions">
        <button type="button" className="btn" onClick={onDone}>
          Cancel
        </button>
        <button className="btn btn--primary" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Save guest'}
        </button>
      </div>
    </form>
  );
}
