import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BellRing, CheckCircle2, ChefHat, Clock, ConciergeBell, Footprints, PackageCheck, XCircle } from 'lucide-react';
import { ORDER_FLOW, type OrderStatus, type RoomOrder } from '@hotel/shared';
import { ago, dateTime, money, timeOnly } from '../../lib/money';
import { orders, type OrderFilter } from '../../lib/services/hms';
import { useAuth } from '../auth';
import { Chips, EmptyState, PageHeader, Tile, useAction, useConfirm } from '../kit';

export const ORDER_LABEL: Record<OrderStatus, string> = {
  placed: 'New',
  accepted: 'Accepted',
  preparing: 'Preparing',
  on_the_way: 'On the way',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const NEXT_ACTION: Partial<Record<OrderStatus, { label: string; icon: typeof CheckCircle2 }>> = {
  placed: { label: 'Accept', icon: CheckCircle2 },
  accepted: { label: 'Start preparing', icon: ChefHat },
  preparing: { label: 'Send to room', icon: Footprints },
  on_the_way: { label: 'Mark delivered', icon: PackageCheck },
};

const COLUMNS: OrderStatus[] = ['placed', 'accepted', 'preparing', 'on_the_way'];

export function OrdersPage() {
  const [filter, setFilter] = useState<OrderFilter>('active');
  const list = useQuery({ queryKey: ['admin', 'orders', filter], queryFn: () => orders.list(filter), refetchInterval: 15_000 });
  const counts = useQuery({ queryKey: ['admin', 'orders', 'counts'], queryFn: orders.counts, refetchInterval: 15_000 });
  const c = counts.data;

  return (
    <>
      <PageHeader title="Room orders" subtitle="In-room dining and requests placed by guests from their phones" />
      <div className="tiles">
        <Tile label="New — waiting to accept" value={c?.placed ?? '—'} icon={<BellRing size={18} />} hint={c?.placed ? 'Accept quickly, guests see the status live' : 'All caught up'} />
        <Tile label="Active orders" value={c?.active ?? '—'} icon={<ConciergeBell size={18} />} />
        <Tile label="Delivered today" value={c?.deliveredToday ?? '—'} icon={<PackageCheck size={18} />} />
        <Tile label="Room service today" value={c ? money(c.revenueTodayCents) : '—'} hint="Charged to guest rooms" />
      </div>

      <div className="toolbar toolbar--bare">
        <Chips<OrderFilter>
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'active', label: 'Active', count: c?.active },
            { value: 'delivered', label: 'Delivered', count: c?.delivered },
            { value: 'cancelled', label: 'Cancelled', count: c?.cancelled },
            { value: 'all', label: 'All', count: c?.all },
          ]}
        />
      </div>

      {list.isLoading ? (
        <div className="board board--4">
          {COLUMNS.map((s) => (
            <div key={s} className="skeleton" style={{ height: 320 }} />
          ))}
        </div>
      ) : filter === 'active' ? (
        <div className="board board--4">
          {COLUMNS.map((s) => {
            const items = (list.data ?? []).filter((o) => o.status === s);
            return (
              <section key={s} className={`board__col board__col--order-${s}`} aria-label={ORDER_LABEL[s]}>
                <header>
                  <h2>{ORDER_LABEL[s]}</h2>
                  <span className="chips__count">{items.length}</span>
                </header>
                <div className="board__list">
                  {items.length === 0 ? <EmptyState title="Nothing here" /> : items.map((o) => <OrderCard key={o.id} order={o} />)}
                </div>
              </section>
            );
          })}
        </div>
      ) : (list.data ?? []).length === 0 ? (
        <div className="card">
          <EmptyState title="No orders" />
        </div>
      ) : (
        <div className="order-grid">
          {list.data!.map((o) => (
            <OrderCard key={o.id} order={o} />
          ))}
        </div>
      )}
    </>
  );
}

export function OrderCard({ order: o }: { order: RoomOrder }) {
  const { user, can } = useAuth();
  const confirm = useConfirm();
  const by = user?.name ?? 'Staff';
  const advance = useAction(() => orders.advance(o.id, by), (r) => `${r.number}: ${ORDER_LABEL[r.status].toLowerCase()}`);
  const cancel = useAction(() => orders.cancel(o.id, by), (r) => `${r.number} cancelled`);
  const next = NEXT_ACTION[o.status];
  const closed = ORDER_FLOW[o.status] === null;
  const isNew = o.status === 'placed';

  return (
    <article className={`order-card ${isNew ? 'order-card--new' : ''}`}>
      <header>
        <div>
          <b>Room {o.room.number}</b>
          <span className="muted small">
            {o.guest.name} · <span className="mono">{o.number}</span>
          </span>
        </div>
        <span className={`badge badge--order-${o.status}`}>{ORDER_LABEL[o.status]}</span>
      </header>
      <ul className="order-card__items">
        {o.items.map((i) => (
          <li key={i.menuItemId}>
            <span>
              <b>{i.quantity}×</b> {i.name}
            </span>
            <span className="muted">{i.unitCents ? money(i.unitCents * i.quantity) : 'Free'}</span>
          </li>
        ))}
      </ul>
      {o.notes && <p className="order-card__notes">“{o.notes}”</p>}
      <div className="order-card__meta">
        <span>
          <Clock size={13} /> {closed ? dateTime(o.updatedAt) : `${ago(o.placedAt)} · ${o.deliverAt ? `deliver at ${o.deliverAt}` : 'ASAP'}`}
        </span>
        <b>{money(o.totalCents)}</b>
      </div>
      {!closed && (
        <footer>
          {next && can('orders.handle') && (
            <button className={`btn btn--sm ${isNew ? 'btn--primary' : ''}`} disabled={advance.isPending} onClick={() => advance.mutate(undefined)}>
              <next.icon size={15} /> {next.label}
            </button>
          )}
          {can('orders.cancel') && (
            <button
              className="icon-btn icon-btn--sm icon-btn--danger"
              aria-label={`Cancel ${o.number}`}
              title="Cancel order"
              onClick={async () => {
                if (await confirm({ title: `Cancel ${o.number}?`, text: `The guest in room ${o.room.number} will see that the order was cancelled and won't be charged.`, confirmLabel: 'Cancel order', danger: true }))
                  cancel.mutate(undefined);
              }}
            >
              <XCircle size={15} />
            </button>
          )}
        </footer>
      )}
      {closed && (
        <p className="muted small order-card__done">
          {o.status === 'delivered' ? 'Delivered' : 'Cancelled'} at {timeOnly(o.updatedAt)} by {o.history.at(-1)?.by}
        </p>
      )}
    </article>
  );
}
