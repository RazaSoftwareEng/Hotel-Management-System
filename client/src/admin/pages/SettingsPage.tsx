import { useEffect, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bell, Building2, Database, Receipt } from 'lucide-react';
import { currencies, hotelSettings, type HotelSettings } from '@hotel/shared';
import { Field } from '../../components/ui';
import { USE_MOCK } from '../../lib/config';
import { validate, type FieldErrors } from '../../lib/forms';
import { setCurrency } from '../../lib/money';
import { settings as settingsApi } from '../../lib/services/hms';
import { PageHeader, useAction, useConfirm } from '../kit';

export function SettingsPage() {
  const { data } = useQuery({ queryKey: ['admin', 'settings'], queryFn: settingsApi.get });
  if (!data) return <div className="skeleton" style={{ height: 520 }} />;
  return <SettingsForm initial={data} />;
}

function SettingsForm({ initial }: { initial: HotelSettings }) {
  const [form, setForm] = useState(initial);
  const [tax, setTax] = useState(String(initial.taxRatePct));
  const [errors, setErrors] = useState<FieldErrors>({});
  const confirm = useConfirm();
  useEffect(() => {
    setForm(initial);
    setTax(String(initial.taxRatePct));
  }, [initial]);

  const save = useAction(async () => {
    const r = validate(hotelSettings, { ...form, taxRatePct: tax.trim() === '' ? undefined : Number(tax) });
    if (!r.ok) throw Object.assign(new Error('Please fix the highlighted fields'), { fields: r.errors });
    const saved = await settingsApi.update(r.data);
    setCurrency(saved.currency);
    return saved;
  }, 'Settings saved');
  const reset = useAction(() => settingsApi.resetDemoData(), 'Demo data restored');

  const dirty = JSON.stringify({ ...form, taxRatePct: Number(tax) }) !== JSON.stringify(initial);
  const text = (k: 'hotelName' | 'email' | 'phone' | 'address' | 'checkInTime' | 'checkOutTime') => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  function submit(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    save.mutate(undefined, { onError: (err) => setErrors((err as { fields?: FieldErrors }).fields ?? {}) });
  }

  return (
    <form onSubmit={submit} noValidate>
      <PageHeader
        title="Settings"
        subtitle="Hotel profile, billing defaults and notifications"
        actions={
          <>
            <button type="button" className="btn" disabled={!dirty || save.isPending} onClick={() => { setForm(initial); setTax(String(initial.taxRatePct)); setErrors({}); }}>
              Discard
            </button>
            <button className="btn btn--primary" disabled={!dirty || save.isPending}>
              {save.isPending ? 'Saving…' : 'Save changes'}
            </button>
          </>
        }
      />

      <div className="settings">
        <section className="card settings__section">
          <div className="settings__intro">
            <Building2 size={20} />
            <div>
              <h2>Hotel profile</h2>
              <p className="muted small">Shown on invoices and guest emails.</p>
            </div>
          </div>
          <div className="form">
            <div className="grid-2">
              <Field label="Hotel name" error={errors.hotelName}>
                <input value={form.hotelName} onChange={text('hotelName')} />
              </Field>
              <Field label="Front desk email" error={errors.email}>
                <input type="email" value={form.email} onChange={text('email')} />
              </Field>
              <Field label="Phone" error={errors.phone}>
                <input value={form.phone} onChange={text('phone')} />
              </Field>
            </div>
            <Field label="Address" error={errors.address}>
              <input value={form.address} onChange={text('address')} />
            </Field>
          </div>
        </section>

        <section className="card settings__section">
          <div className="settings__intro">
            <Receipt size={20} />
            <div>
              <h2>Stay &amp; billing</h2>
              <p className="muted small">Defaults for new reservations and invoices.</p>
            </div>
          </div>
          <div className="form">
            <div className="grid-4">
              <Field label="Currency" error={errors.currency}>
                <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value as HotelSettings['currency'] })}>
                  {currencies.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="Tax rate (%)" error={errors.taxRatePct}>
                <input inputMode="decimal" value={tax} onChange={(e) => setTax(e.target.value)} />
              </Field>
              <Field label="Check-in time" error={errors.checkInTime}>
                <input type="time" value={form.checkInTime} onChange={text('checkInTime')} />
              </Field>
              <Field label="Check-out time" error={errors.checkOutTime}>
                <input type="time" value={form.checkOutTime} onChange={text('checkOutTime')} />
              </Field>
            </div>
          </div>
        </section>

        <section className="card settings__section">
          <div className="settings__intro">
            <Bell size={20} />
            <div>
              <h2>Notifications</h2>
              <p className="muted small">Emails sent to the front desk address.</p>
            </div>
          </div>
          <div className="toggles">
            <Toggle label="New booking received" text="Email when a reservation arrives from any channel." checked={form.notifyNewBooking} onChange={(v) => setForm({ ...form, notifyNewBooking: v })} />
            <Toggle label="Cancellation" text="Email when a guest or channel cancels." checked={form.notifyCancellation} onChange={(v) => setForm({ ...form, notifyCancellation: v })} />
            <Toggle label="Daily summary" text="Morning email with arrivals, departures and occupancy." checked={form.notifyDailySummary} onChange={(v) => setForm({ ...form, notifyDailySummary: v })} />
          </div>
        </section>

        {USE_MOCK && (
          <section className="card settings__section settings__section--danger">
            <div className="settings__intro">
              <Database size={20} />
              <div>
                <h2>Demo data</h2>
                <p className="muted small">All data in this panel is sample data stored in this browser. Restore it to the original state at any time.</p>
              </div>
            </div>
            <div>
              <button
                type="button"
                className="btn btn--danger"
                disabled={reset.isPending}
                onClick={async () => {
                  if (await confirm({ title: 'Reset demo data?', text: 'Every change you made (reservations, guests, payments, settings) will be replaced with fresh sample data.', confirmLabel: 'Reset data', danger: true }))
                    reset.mutate(undefined);
                }}
              >
                Reset demo data
              </button>
            </div>
          </section>
        )}
      </div>
    </form>
  );
}

function Toggle({ label, text, checked, onChange }: { label: string; text: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="toggle">
      <span>
        <b>{label}</b>
        <span className="muted small">{text}</span>
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle__track" aria-hidden="true" />
    </label>
  );
}
