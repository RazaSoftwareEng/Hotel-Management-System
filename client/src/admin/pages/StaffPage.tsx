import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Minus, Pencil, ShieldCheck, UserPlus } from 'lucide-react';
import { departments, staffFields, type Department, type StaffProfile, type StaffRole } from '@hotel/shared';
import { Alert, Field, Modal } from '../../components/ui';
import { errorInfo, validate, type FieldErrors } from '../../lib/forms';
import { dateTime } from '../../lib/money';
import { USE_MOCK } from '../../lib/config';
import { staff as staffApi } from '../../lib/services/hms';
import { useAuth } from '../auth';
import { Chips, EmptyState, PageHeader, TableSkeleton, initials, useAction } from '../kit';

const ACCESS_LABEL: Record<StaffRole | 'NONE', string> = { ADMIN: 'Admin', MANAGER: 'Manager', NONE: 'No login' };

/** What each access level can do — shown as a matrix so the rules are clear. */
const MATRIX: { area: string; admin: string; manager: string; guest: string }[] = [
  { area: 'Dashboard & reports', admin: 'View', manager: 'View', guest: '—' },
  { area: 'Reservations', admin: 'Add, edit, cancel', manager: 'Add, check in/out', guest: 'Own bookings' },
  { area: 'Guests', admin: 'Add, edit', manager: 'Add, view', guest: 'Own profile' },
  { area: 'Room orders', admin: 'Handle, cancel', manager: 'Handle', guest: 'Order & track' },
  { area: 'Rooms & rates', admin: 'Add, edit, delete', manager: 'View', guest: '—' },
  { area: 'Housekeeping', admin: 'All, incl. delete', manager: 'Add, assign, complete', guest: '—' },
  { area: 'Billing', admin: 'Take payments', manager: 'Take payments', guest: 'Own bill' },
  { area: 'Staff & settings', admin: 'Full control', manager: '—', guest: '—' },
];

export function StaffPage() {
  const { user } = useAuth();
  const [dept, setDept] = useState<Department | 'ALL'>('ALL');
  const [editing, setEditing] = useState<StaffProfile | 'new' | null>(null);
  const { data, isLoading } = useQuery({ queryKey: ['admin', 'staff'], queryFn: staffApi.list });
  const list = (data ?? []).filter((s) => dept === 'ALL' || s.department === dept);
  const logins = data?.filter((s) => s.role && s.active).length ?? 0;

  return (
    <>
      <PageHeader
        title="Staff"
        subtitle={`${data?.filter((s) => s.active).length ?? 0} active team members · ${logins} can sign in`}
        actions={
          <button className="btn btn--primary" onClick={() => setEditing('new')}>
            <UserPlus size={18} /> Add team member
          </button>
        }
      />
      <div className="card card--flush">
        <div className="toolbar">
          <Chips<Department | 'ALL'>
            value={dept}
            onChange={setDept}
            options={[{ value: 'ALL', label: 'All', count: data?.length }, ...departments.map((d) => ({ value: d, label: d, count: data?.filter((s) => s.department === d).length }))]}
          />
        </div>
        {isLoading ? (
          <TableSkeleton rows={5} />
        ) : list.length === 0 ? (
          <EmptyState title="Nobody in this department" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Department</th>
                  <th>Access</th>
                  <th>Phone</th>
                  <th className="num">Open tasks</th>
                  <th>Last sign-in</th>
                  <th>Status</th>
                  <th className="actions-col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.map((s) => (
                  <tr key={s.id} className={s.active ? '' : 'is-inactive'}>
                    <td>
                      <span className="cell-person">
                        <span className="avatar avatar--sm">{initials(s.name)}</span>
                        <span>
                          {s.name}
                          {s.id === user?.id && <span className="muted"> (you)</span>}
                          <small className="muted">{s.email}</small>
                        </span>
                      </span>
                    </td>
                    <td className="nowrap">{s.department}</td>
                    <td>
                      <span className={`badge badge--role-${(s.role ?? 'none').toLowerCase()}`}>{ACCESS_LABEL[s.role ?? 'NONE']}</span>
                    </td>
                    <td className="nowrap">{s.phone || '—'}</td>
                    <td className="num">{s.openTasks}</td>
                    <td className="nowrap">{s.lastLoginAt ? dateTime(s.lastLoginAt) : s.role ? 'Never' : '—'}</td>
                    <td>
                      <span className={`status-dot ${s.active ? 'is-on' : ''}`}>{s.active ? 'Active' : 'Inactive'}</span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button className="icon-btn icon-btn--sm" onClick={() => setEditing(s)} aria-label={`Edit ${s.name}`} title="Edit">
                          <Pencil size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <section className="card roles-card">
        <header className="card__head">
          <div>
            <h2>Roles &amp; access</h2>
            <p className="muted small">Three roles: Admin and Manager sign in here; guests use the guest portal on their phone.</p>
          </div>
          <ShieldCheck size={20} className="muted" />
        </header>
        <div className="table-wrap matrix-wrap">
          <table className="table matrix">
            <thead>
              <tr>
                <th>Area</th>
                <th>
                  <span className="badge badge--role-admin">Admin</span>
                </th>
                <th>
                  <span className="badge badge--role-manager">Manager</span>
                </th>
                <th>
                  <span className="badge badge--role-guest">Guest</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {MATRIX.map((m) => (
                <tr key={m.area}>
                  <td>
                    <b>{m.area}</b>
                  </td>
                  {[m.admin, m.manager, m.guest].map((v, i) => (
                    <td key={i} className={v === '—' ? 'muted' : ''}>
                      {v === '—' ? <Minus size={15} aria-label="No access" /> : (
                        <span className="matrix__yes">
                          <Check size={15} /> {v}
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Modal open={editing !== null} title={editing === 'new' ? 'Add team member' : `Edit ${editing?.name ?? ''}`} onClose={() => setEditing(null)}>
        {editing !== null && <StaffForm member={editing === 'new' ? null : editing} selfId={user?.id ?? ''} onDone={() => setEditing(null)} />}
      </Modal>
    </>
  );
}

function StaffForm({ member, selfId, onDone }: { member: StaffProfile | null; selfId: string; onDone: () => void }) {
  const isSelf = member?.id === selfId;
  const [form, setForm] = useState({
    name: member?.name ?? '',
    email: member?.email ?? '',
    phone: member?.phone ?? '',
    department: member?.department ?? ('Front office' as Department),
    role: member?.role ?? null,
    active: member?.active ?? true,
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState('');
  const save = useAction(async () => {
    const r = validate(staffFields, form);
    if (!r.ok) throw Object.assign(new Error('Please fix the highlighted fields'), { fields: r.errors });
    return member ? staffApi.update(member.id, r.data, selfId) : staffApi.create(r.data);
  }, member ? 'Team member updated' : 'Team member added');

  function submit(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    setMessage('');
    save.mutate(undefined, {
      onSuccess: onDone,
      onError: (err) => {
        const f = (err as { fields?: FieldErrors }).fields;
        if (f) setErrors(f);
        else setMessage(errorInfo(err).message);
      },
    });
  }
  return (
    <form className="form" onSubmit={submit} noValidate>
      {message && <Alert>{message}</Alert>}
      <div className="grid-2">
        <Field label="Full name" error={errors.name}>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Email" error={errors.email}>
          <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Phone" error={errors.phone}>
          <input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </Field>
        <Field label="Department" error={errors.department}>
          <select value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value as Department })}>
            {departments.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </Field>
      </div>
      <fieldset className="access-pick" disabled={isSelf}>
        <legend className="field__label">Admin panel access</legend>
        {(['NONE', 'MANAGER', 'ADMIN'] as const).map((a) => (
          <label key={a} className={`access-pick__opt ${(form.role ?? 'NONE') === a ? 'is-selected' : ''}`}>
            <input type="radio" name="access" checked={(form.role ?? 'NONE') === a} onChange={() => setForm({ ...form, role: a === 'NONE' ? null : a })} />
            <span>
              <b>{ACCESS_LABEL[a]}</b>
              <small className="muted">
                {a === 'NONE' ? 'Works at the hotel, does not sign in' : a === 'MANAGER' ? 'View everything, add records, run the front desk. No edit or delete.' : 'Full control, including staff and settings'}
              </small>
            </span>
          </label>
        ))}
        {isSelf && <small className="muted">You can't change your own access.</small>}
      </fieldset>
      {!isSelf && (
        <label className="checkbox">
          <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Active
        </label>
      )}
      {!member && form.role && USE_MOCK && <p className="muted small">In demo mode new logins are listed here but can't sign in yet. Invitations arrive with the Supabase backend.</p>}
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
