import { useState, type FormEvent } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Banknote, CircleDollarSign, FileText, Hotel, Printer, Receipt, Wallet } from 'lucide-react';
import { paymentInput, paymentMethods, type Invoice, type InvoiceStatus, type PaymentMethod } from '@hotel/shared';
import { Field, Modal, Pager } from '../../components/ui';
import { validate, type FieldErrors } from '../../lib/forms';
import { dateTime, longDate, money, shortDate } from '../../lib/money';
import { billing, settings as settingsApi } from '../../lib/services/hms';
import { Chips, EmptyState, PageHeader, SearchBox, TableSkeleton, Tile, useAction } from '../kit';

const STATUS_LABEL: Record<InvoiceStatus, string> = { paid: 'Paid', partial: 'Partly paid', unpaid: 'Unpaid' };

export function BillingPage() {
  const [status, setStatus] = useState<InvoiceStatus | 'all'>('all');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState<string | null>(null);
  const [paying, setPaying] = useState<Invoice | null>(null);

  const query = { status: status === 'all' ? undefined : status, q, page };
  const { data, isLoading } = useQuery({ queryKey: ['admin', 'billing', query], queryFn: () => billing.list(query), placeholderData: keepPreviousData });
  const s = data?.summary;

  return (
    <>
      <PageHeader title="Billing" subtitle="Invoices, balances and payments for every stay" />
      <div className="tiles">
        <Tile label="Outstanding balance" value={s ? money(s.outstandingCents, { whole: true }) : '—'} icon={<Wallet size={18} />} />
        <Tile label="Collected today" value={s ? money(s.collectedTodayCents, { whole: true }) : '—'} icon={<Banknote size={18} />} />
        <Tile label="Collected this month" value={s ? money(s.collectedMonthCents, { whole: true }) : '—'} icon={<CircleDollarSign size={18} />} />
        <Tile label="In-house guests with a balance" value={s?.unpaidInHouse ?? '—'} icon={<Hotel size={18} />} hint="Collect before check-out" />
      </div>

      <div className="card card--flush">
        <div className="toolbar">
          <Chips<InvoiceStatus | 'all'>
            value={status}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All', count: s?.counts.all },
              { value: 'unpaid', label: 'Unpaid', count: s?.counts.unpaid },
              { value: 'partial', label: 'Partly paid', count: s?.counts.partial },
              { value: 'paid', label: 'Paid', count: s?.counts.paid },
            ]}
          />
          <SearchBox
            value={q}
            onChange={(v) => {
              setQ(v);
              setPage(1);
            }}
            placeholder="Search invoice, guest or room"
          />
        </div>
        {isLoading ? (
          <TableSkeleton />
        ) : !data || data.items.length === 0 ? (
          <EmptyState title="No invoices found" />
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Invoice</th>
                    <th>Guest</th>
                    <th>Stay</th>
                    <th className="num">Total</th>
                    <th className="num">Paid</th>
                    <th className="num">Balance</th>
                    <th>Status</th>
                    <th className="actions-col">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((inv) => (
                    <tr key={inv.number} className="row-link" onClick={() => setViewing(inv.reservation.id)}>
                      <td className="nowrap">
                        <b className="mono">{inv.number}</b>
                        <small className="cell-sub">{inv.reservation.reference}</small>
                      </td>
                      <td className="nowrap">
                        {inv.reservation.guest.name}
                        <small className="cell-sub">Room {inv.reservation.room.number}</small>
                      </td>
                      <td className="nowrap">
                        {shortDate(inv.reservation.checkIn)} – {shortDate(inv.reservation.checkOut)}
                      </td>
                      <td className="num">{money(inv.totalCents)}</td>
                      <td className="num">{money(inv.paidCents)}</td>
                      <td className={`num ${inv.balanceCents > 0 ? 'text-warn' : ''}`}>
                        <b>{money(inv.balanceCents)}</b>
                      </td>
                      <td>
                        <span className={`badge badge--inv-${inv.status}`}>{STATUS_LABEL[inv.status]}</span>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className="row-actions">
                          {inv.balanceCents > 0 && (
                            <button className="btn btn--sm btn--primary" onClick={() => setPaying(inv)}>
                              <Receipt size={15} /> Take payment
                            </button>
                          )}
                          <button className="icon-btn icon-btn--sm" onClick={() => setViewing(inv.reservation.id)} aria-label={`View ${inv.number}`} title="View invoice">
                            <FileText size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="card__foot">
              <span className="muted small">{data.total} invoices</span>
              <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />
            </div>
          </>
        )}
      </div>

      <Modal open={viewing !== null} title="Invoice" onClose={() => setViewing(null)} size="lg">
        {viewing && (
          <InvoiceView
            reservationId={viewing}
            onPay={(inv) => {
              setViewing(null);
              setPaying(inv);
            }}
          />
        )}
      </Modal>
      <Modal open={paying !== null} title={`Take payment · ${paying?.number ?? ''}`} onClose={() => setPaying(null)}>
        {paying && <PaymentForm invoice={paying} onDone={() => setPaying(null)} />}
      </Modal>
    </>
  );
}

function InvoiceView({ reservationId, onPay }: { reservationId: string; onPay: (inv: Invoice) => void }) {
  const { data: inv } = useQuery({ queryKey: ['admin', 'billing', 'one', reservationId], queryFn: () => billing.get(reservationId) });
  const hotel = useQuery({ queryKey: ['admin', 'settings'], queryFn: settingsApi.get });
  if (!inv || !hotel.data) return <div className="skeleton" style={{ height: 420 }} />;
  const r = inv.reservation;
  return (
    <>
      <div className="invoice" id="printable-invoice">
        <div className="invoice__top">
          <div>
            <div className="invoice__brand">{hotel.data.hotelName}</div>
            <p className="muted small">
              {hotel.data.address}
              <br />
              {hotel.data.phone} · {hotel.data.email}
            </p>
          </div>
          <div className="invoice__meta">
            <h2>Invoice</h2>
            <p className="mono">{inv.number}</p>
            <span className={`badge badge--inv-${inv.status}`}>{STATUS_LABEL[inv.status]}</span>
          </div>
        </div>
        <div className="invoice__parties">
          <div>
            <span className="muted small">Billed to</span>
            <b>{r.guest.name}</b>
            <span className="small">{r.guest.email}</span>
            <span className="small">{r.guest.phone}</span>
          </div>
          <div>
            <span className="muted small">Stay</span>
            <b>
              {longDate(r.checkIn)} – {longDate(r.checkOut)}
            </b>
            <span className="small">
              Room {r.room.number} · {r.nights} night{r.nights > 1 ? 's' : ''}
            </span>
            <span className="small mono">{r.reference}</span>
          </div>
        </div>
        <table className="invoice__lines">
          <thead>
            <tr>
              <th>Description</th>
              <th className="num">Nights</th>
              <th className="num">Rate</th>
              <th className="num">Amount</th>
            </tr>
          </thead>
          <tbody>
            {inv.lines.map((l) => (
              <tr key={l.description}>
                <td>{l.description}</td>
                <td className="num">{l.quantity}</td>
                <td className="num">{money(l.unitCents)}</td>
                <td className="num">{money(l.totalCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="invoice__totals">
          <dt>Subtotal</dt>
          <dd>{money(inv.subtotalCents)}</dd>
          <dt>Tax ({hotel.data.taxRatePct}%)</dt>
          <dd>{money(inv.taxCents)}</dd>
          <dt className="invoice__grand">Total</dt>
          <dd className="invoice__grand">{money(inv.totalCents)}</dd>
          <dt>Paid</dt>
          <dd>− {money(inv.paidCents)}</dd>
          <dt className="invoice__due">Balance due</dt>
          <dd className="invoice__due">{money(inv.balanceCents)}</dd>
        </dl>
        {inv.payments.length > 0 && (
          <>
            <h3 className="invoice__h3">Payments</h3>
            <ul className="history">
              {inv.payments.map((p) => (
                <li key={p.id}>
                  <div>
                    <b>{p.method}</b>
                    <span className="muted small">
                      {dateTime(p.paidAt)}
                      {p.note ? ` · ${p.note}` : ''}
                    </span>
                  </div>
                  <span className="history__amount">{money(p.amountCents)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="muted small invoice__thanks">Thank you for staying with us.</p>
      </div>
      <div className="actions no-print">
        <button className="btn" onClick={() => window.print()}>
          <Printer size={16} /> Print
        </button>
        {inv.balanceCents > 0 && (
          <button className="btn btn--primary" onClick={() => onPay(inv)}>
            <Receipt size={16} /> Take payment
          </button>
        )}
      </div>
    </>
  );
}

function PaymentForm({ invoice, onDone }: { invoice: Invoice; onDone: () => void }) {
  const [amount, setAmount] = useState((invoice.balanceCents / 100).toFixed(2));
  const [method, setMethod] = useState<PaymentMethod>('Card');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const save = useAction(
    async () => {
      const value = Number(amount);
      const r = validate(paymentInput, { amountCents: amount.trim() && !Number.isNaN(value) ? Math.round(value * 100) : undefined, method, note });
      if (!r.ok) throw Object.assign(new Error('Please fix the highlighted fields'), { fields: r.errors });
      return billing.addPayment(invoice.reservation.id, r.data);
    },
    (inv) => (inv.balanceCents === 0 ? `${inv.number} fully paid` : `Payment recorded. ${money(inv.balanceCents)} still due`),
  );
  function submit(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    save.mutate(undefined, { onSuccess: onDone, onError: (err) => setErrors((err as { fields?: FieldErrors }).fields ?? {}) });
  }
  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="pay-summary">
        <span>
          {invoice.reservation.guest.name} · Room {invoice.reservation.room.number}
        </span>
        <span>
          Balance due <b>{money(invoice.balanceCents)}</b>
        </span>
      </div>
      <div className="grid-2">
        <Field label="Amount" error={errors.amountCents}>
          <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Method" error={errors.method}>
          <select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
            {paymentMethods.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Note (optional)" error={errors.note}>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. card ending 4242" />
      </Field>
      <div className="actions">
        <button type="button" className="btn" onClick={onDone}>
          Cancel
        </button>
        <button className="btn btn--primary" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Record payment'}
        </button>
      </div>
    </form>
  );
}
