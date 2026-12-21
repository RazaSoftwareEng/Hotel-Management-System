import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Leaf, Minus, Plus, ShoppingBag, Star } from 'lucide-react';
import { menuCategories, type MenuCategory, type MenuItem } from '@hotel/shared';
import { Modal } from '../components/ui';
import { errorInfo } from '../lib/forms';
import { money } from '../lib/money';
import { guestPortal } from '../lib/services/hms';
import { useToast } from '../admin/kit';

type Cart = Record<string, number>;

export function GuestMenu() {
  const [params] = useSearchParams();
  const initial = menuCategories.includes(params.get('c') as MenuCategory) ? (params.get('c') as MenuCategory) : 'Breakfast';
  const [category, setCategory] = useState<MenuCategory>(initial);
  const [cart, setCart] = useState<Cart>({});
  const [checkout, setCheckout] = useState(false);
  const menu = useQuery({ queryKey: ['guest', 'menu'], queryFn: guestPortal.menu });
  const stays = useQuery({ queryKey: ['guest', 'stays'], queryFn: guestPortal.stays });
  const canOrder = stays.data?.some((s) => s.canOrder);

  const byId = useMemo(() => new Map((menu.data ?? []).map((m) => [m.id, m])), [menu.data]);
  const lines = Object.entries(cart)
    .filter(([, q]) => q > 0)
    .map(([id, q]) => ({ item: byId.get(id)!, quantity: q }))
    .filter((l) => l.item);
  const count = lines.reduce((n, l) => n + l.quantity, 0);
  const total = lines.reduce((n, l) => n + l.quantity * l.item.priceCents, 0);
  const change = (id: string, d: number) => setCart((c) => ({ ...c, [id]: Math.max(0, Math.min(20, (c[id] ?? 0) + d)) }));

  if (stays.data && !canOrder) {
    return (
      <div className="card">
        <h2>Room ordering</h2>
        <p className="muted">You can order food, drinks and room requests once you have checked in. See you soon!</p>
      </div>
    );
  }

  return (
    <div className="gp-stack gp-menu">
      <div className="gp-cats" role="tablist" aria-label="Menu categories">
        {menuCategories.map((c) => (
          <button key={c} role="tab" aria-selected={category === c} onClick={() => setCategory(c)}>
            {c}
          </button>
        ))}
      </div>

      {menu.isLoading ? (
        <div className="skeleton" style={{ height: 300 }} />
      ) : (
        <ul className="menu-list">
          {(menu.data ?? [])
            .filter((m) => m.category === category)
            .map((m) => (
              <MenuRow key={m.id} item={m} qty={cart[m.id] ?? 0} onChange={(d) => change(m.id, d)} />
            ))}
        </ul>
      )}

      {count > 0 && (
        <button className="cart-bar" onClick={() => setCheckout(true)}>
          <span className="cart-bar__count">
            <ShoppingBag size={18} /> {count}
          </span>
          <span>View order</span>
          <b>{total ? money(total) : 'Free'}</b>
        </button>
      )}

      <Modal open={checkout} title="Your order" onClose={() => setCheckout(false)}>
        {checkout && <Checkout lines={lines} total={total} onChange={change} onDone={() => setCart({})} onClose={() => setCheckout(false)} />}
      </Modal>
    </div>
  );
}

function MenuRow({ item: m, qty, onChange }: { item: MenuItem; qty: number; onChange: (d: number) => void }) {
  return (
    <li className="menu-item-row">
      <div className="menu-item-row__text">
        <b>
          {m.name}
          {m.popular && (
            <span className="tag-pop">
              <Star size={11} fill="currentColor" /> Popular
            </span>
          )}
          {m.vegetarian && <Leaf size={13} className="veg" aria-label="Vegetarian" />}
        </b>
        {m.description && <span className="muted small">{m.description}</span>}
        <span className="menu-item-row__price">
          {m.priceCents ? money(m.priceCents) : 'Free'} <small className="muted">· ~{m.prepMinutes} min</small>
        </span>
      </div>
      {qty === 0 ? (
        <button className="btn btn--sm" onClick={() => onChange(1)} aria-label={`Add ${m.name}`}>
          <Plus size={15} /> Add
        </button>
      ) : (
        <div className="stepper" aria-label={`${m.name} quantity`}>
          <button onClick={() => onChange(-1)} aria-label={`One less ${m.name}`}>
            <Minus size={15} />
          </button>
          <b aria-live="polite">{qty}</b>
          <button onClick={() => onChange(1)} aria-label={`One more ${m.name}`}>
            <Plus size={15} />
          </button>
        </div>
      )}
    </li>
  );
}

function Checkout({
  lines,
  total,
  onChange,
  onDone,
  onClose,
}: {
  lines: { item: MenuItem; quantity: number }[];
  total: number;
  onChange: (id: string, d: number) => void;
  onDone: () => void;
  onClose: () => void;
}) {
  const [notes, setNotes] = useState('');
  const [when, setWhen] = useState<'asap' | 'later'>('asap');
  const [time, setTime] = useState(() => {
    const d = new Date(Date.now() + 60 * 60_000);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes() < 30 ? 30 : 0).padStart(2, '0')}`;
  });
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const place = useMutation({
    mutationFn: () =>
      guestPortal.placeOrder({
        items: lines.map((l) => ({ menuItemId: l.item.id, quantity: l.quantity })),
        notes,
        deliverAt: when === 'later' ? time : null,
      }),
    onSuccess: (o) => {
      void qc.invalidateQueries({ queryKey: ['guest'] });
      toast('success', `Order ${o.number} sent to the kitchen. We'll update you here.`);
      onDone();
      onClose();
      navigate('/guest/orders');
    },
  });
  const longest = Math.max(...lines.map((l) => l.item.prepMinutes), 0);

  return (
    <div className="form">
      <ul className="checkout-lines">
        {lines.map((l) => (
          <li key={l.item.id}>
            <span>{l.item.name}</span>
            <div className="stepper stepper--sm">
              <button onClick={() => onChange(l.item.id, -1)} aria-label={`One less ${l.item.name}`}>
                <Minus size={13} />
              </button>
              <b>{l.quantity}</b>
              <button onClick={() => onChange(l.item.id, 1)} aria-label={`One more ${l.item.name}`}>
                <Plus size={13} />
              </button>
            </div>
            <span className="checkout-lines__amt">{l.item.priceCents ? money(l.item.priceCents * l.quantity) : 'Free'}</span>
          </li>
        ))}
      </ul>
      <div className="seg-control" role="group" aria-label="Delivery time">
        <button type="button" aria-pressed={when === 'asap'} onClick={() => setWhen('asap')}>
          As soon as possible (~{longest + 10} min)
        </button>
        <button type="button" aria-pressed={when === 'later'} onClick={() => setWhen('later')}>
          Schedule
        </button>
      </div>
      {when === 'later' && (
        <label className="field">
          <span className="field__label">Deliver at</span>
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </label>
      )}
      <label className="field">
        <span className="field__label">Notes for the kitchen (optional)</span>
        <textarea rows={2} maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Less spicy, no onions, ring the bell…" />
      </label>
      <div className="checkout-total">
        <span>Charged to your room</span>
        <b>{total ? money(total) : 'Free'}</b>
      </div>
      <p className="muted small" style={{ margin: 0 }}>
        Taxes are added to your final bill.
      </p>
      {place.error && <div className="alert alert--error">{errorInfo(place.error).message}</div>}
      <button className="btn btn--primary btn--lg btn--block" disabled={place.isPending || lines.length === 0} onClick={() => place.mutate()}>
        {place.isPending ? 'Sending…' : 'Place order'}
      </button>
    </div>
  );
}
