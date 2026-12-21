import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Check, XCircle } from 'lucide-react';
import type { OrderStatus } from '@hotel/shared';
import { useConfirm, EmptyState, useToast } from '../admin/kit';
import { ago, dateTime, money, timeOnly } from '../lib/money';
import { guestPortal } from '../lib/services/hms';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { errorInfo } from '../lib/forms';

const STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'placed', label: 'Sent' },
  { status: 'accepted', label: 'Accepted' },
  { status: 'preparing', label: 'Preparing' },
  { status: 'on_the_way', label: 'On the way' },
  { status: 'delivered', label: 'Delivered' },
];

export function OrderProgress({ status, compact = false }: { status: OrderStatus; compact?: boolean }) {
  if (status === 'cancelled') return <span className="badge badge--cancelled">Cancelled</span>;
  const at = STEPS.findIndex((s) => s.status === status);
  return (
    <ol className={`progress-steps${compact ? ' progress-steps--compact' : ''}`} aria-label={`Status: ${STEPS[at]?.label}`}>
      {STEPS.map((s, i) => (
        <li key={s.status} className={i < at ? 'is-done' : i === at ? 'is-current' : ''}>
          <span className="progress-steps__dot">{i < at || status === 'delivered' ? <Check size={11} /> : null}</span>
          {!compact && <span className="progress-steps__label">{s.label}</span>}
        </li>
      ))}
    </ol>
  );
}

export function GuestOrders() {
  const { data, isLoading } = useQuery({ queryKey: ['guest', 'orders'], queryFn: guestPortal.myOrders, refetchInterval: 8_000 });
  const confirm = useConfirm();
  const qc = useQueryClient();
  const toast = useToast();
  const cancel = useMutation({
    mutationFn: (id: string) => guestPortal.cancelOrder(id),
    onSuccess: (o) => {
      void qc.invalidateQueries({ queryKey: ['guest'] });
      toast('success', `${o.number} cancelled`);
    },
    onError: (err) => toast('error', errorInfo(err).message),
  });

  if (isLoading) return <div className="skeleton" style={{ height: 260 }} />;
  if (!data?.length) {
    return (
      <div className="card">
        <EmptyState title="No orders yet" text="Order food, drinks or room requests and track them here." action={<Link to="/guest/order" className="btn btn--primary">Order now</Link>} />
      </div>
    );
  }
  return (
    <div className="gp-stack">
      <h1 className="gp-h1">My orders</h1>
      {data.map((o) => (
        <article key={o.id} className={`g-order${o.status === 'delivered' || o.status === 'cancelled' ? ' g-order--closed' : ''}`}>
          <header>
            <div>
              <b>{o.number}</b>
              <span className="muted small">
                {o.status === 'delivered' || o.status === 'cancelled' ? dateTime(o.updatedAt) : `${ago(o.placedAt)} · ${o.deliverAt ? `for ${o.deliverAt}` : 'as soon as possible'}`}
              </span>
            </div>
            <b>{o.totalCents ? money(o.totalCents) : 'Free'}</b>
          </header>
          <OrderProgress status={o.status} />
          <ul className="g-order__items">
            {o.items.map((i) => (
              <li key={i.menuItemId}>
                {i.quantity}× {i.name}
              </li>
            ))}
          </ul>
          {o.notes && <p className="muted small">“{o.notes}”</p>}
          {o.status !== 'placed' && o.status !== 'cancelled' && o.history.length > 1 && (
            <p className="muted small" style={{ margin: 0 }}>
              Last update {timeOnly(o.updatedAt)}
            </p>
          )}
          {o.status === 'placed' && (
            <button
              className="btn btn--sm btn--danger"
              disabled={cancel.isPending}
              onClick={async () => {
                if (await confirm({ title: 'Cancel this order?', text: 'You can cancel until the kitchen accepts it.', confirmLabel: 'Cancel order', danger: true })) cancel.mutate(o.id);
              }}
            >
              <XCircle size={15} /> Cancel order
            </button>
          )}
        </article>
      ))}
    </div>
  );
}
