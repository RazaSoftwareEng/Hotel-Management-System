import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { BedDouble, ChevronRight, Phone, Sparkles, UtensilsCrossed } from 'lucide-react';
import { longDate, money } from '../lib/money';
import { guestPortal } from '../lib/services/hms';
import { OrderProgress } from './GuestOrders';

export function GuestHome() {
  const stays = useQuery({ queryKey: ['guest', 'stays'], queryFn: guestPortal.stays });
  const orders = useQuery({ queryKey: ['guest', 'orders'], queryFn: guestPortal.myOrders, refetchInterval: 10_000 });
  const hotel = useQuery({ queryKey: ['guest', 'hotel'], queryFn: guestPortal.hotel });

  if (stays.isLoading) return <div className="skeleton" style={{ height: 220 }} />;
  const current = stays.data?.find((s) => s.status === 'CHECKED_IN');
  const upcoming = stays.data?.find((s) => s.status === 'CONFIRMED' || s.status === 'PENDING');
  const stay = current ?? upcoming;
  const active = (orders.data ?? []).filter((o) => o.status !== 'delivered' && o.status !== 'cancelled');

  return (
    <div className="gp-stack">
      {stay ? (
        <section className={`stay-card${current ? ' stay-card--in' : ''}`}>
          <span className="stay-card__label">{current ? 'You are staying in' : 'Your next stay'}</span>
          <div className="stay-card__room">
            <BedDouble size={22} />
            <b>Room {stay.room.number}</b>
          </div>
          <span>{stay.room.roomTypeName}</span>
          <div className="stay-card__dates">
            <div>
              <small>Check-in</small>
              <b>{longDate(stay.checkIn)}</b>
            </div>
            <div>
              <small>Check-out</small>
              <b>
                {longDate(stay.checkOut)} · {hotel.data?.checkOutTime ?? '12:00'}
              </b>
            </div>
          </div>
          <span className="stay-card__ref mono">{stay.reference}</span>
        </section>
      ) : (
        <section className="card">
          <h2>No upcoming stay</h2>
          <p className="muted">Your past bookings are under Bookings.</p>
        </section>
      )}

      {current ? (
        <div className="quick">
          <Link to="/guest/order" className="quick__btn quick__btn--primary">
            <UtensilsCrossed size={22} />
            <span>
              <b>Order to my room</b>
              <small>Food, drinks &amp; requests</small>
            </span>
            <ChevronRight size={18} />
          </Link>
          <Link to="/guest/order?c=Room%20requests" className="quick__btn">
            <Sparkles size={22} />
            <span>
              <b>Room requests</b>
              <small>Towels, pillows, toiletries — free</small>
            </span>
            <ChevronRight size={18} />
          </Link>
          {hotel.data?.phone && (
            <a href={`tel:${hotel.data.phone.replace(/\s/g, '')}`} className="quick__btn">
              <Phone size={22} />
              <span>
                <b>Call reception</b>
                <small>{hotel.data.phone}</small>
              </span>
              <ChevronRight size={18} />
            </a>
          )}
        </div>
      ) : (
        stay && <p className="note-box">Ordering to your room opens once you have checked in.</p>
      )}

      {active.length > 0 && (
        <section className="gp-section">
          <h2>Your orders in progress</h2>
          {active.map((o) => (
            <Link key={o.id} to="/guest/orders" className="mini-order">
              <div className="mini-order__top">
                <b>{o.number}</b>
                <span>{money(o.totalCents)}</span>
              </div>
              <span className="muted small">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</span>
              <OrderProgress status={o.status} compact />
            </Link>
          ))}
        </section>
      )}

      {current && current.balanceCents > 0 && (
        <Link to="/guest/bookings" className="bill-strip">
          <span>Current bill</span>
          <b>{money(current.grandTotalCents)}</b>
          <ChevronRight size={18} />
        </Link>
      )}
    </div>
  );
}
