import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown } from 'lucide-react';
import { Badge } from '../components/ui';
import { EmptyState } from '../admin/kit';
import { longDate, money } from '../lib/money';
import { guestPortal } from '../lib/services/hms';

export function GuestBookings() {
  const { data, isLoading } = useQuery({ queryKey: ['guest', 'stays'], queryFn: guestPortal.stays });
  const [open, setOpen] = useState<string | null>(null);
  if (isLoading) return <div className="skeleton" style={{ height: 260 }} />;
  if (!data?.length) return <EmptyState title="No bookings yet" />;
  return (
    <div className="gp-stack">
      <h1 className="gp-h1">My bookings</h1>
      {data.map((s) => {
        const expanded = open === s.id || (open === null && s.status === 'CHECKED_IN');
        return (
          <article key={s.id} className="g-booking">
            <button className="g-booking__head" onClick={() => setOpen(expanded ? '' : s.id)} aria-expanded={expanded}>
              <div>
                <b>
                  {longDate(s.checkIn)} – {longDate(s.checkOut)}
                </b>
                <span className="muted small">
                  {s.room.roomTypeName} · Room {s.room.number} · <span className="mono">{s.reference}</span>
                </span>
              </div>
              <Badge value={s.status} />
              <ChevronDown size={18} className={expanded ? 'rot' : ''} />
            </button>
            {expanded && (
              <dl className="bill">
                <dt>
                  Room · {s.nights} night{s.nights > 1 ? 's' : ''} × {money(s.rateCents)}
                </dt>
                <dd>{money(s.totalCents)}</dd>
                <dt>Room service</dt>
                <dd>{money(s.roomServiceCents)}</dd>
                <dt>Tax</dt>
                <dd>{money(s.taxCents)}</dd>
                <dt className="bill__total">Total</dt>
                <dd className="bill__total">{money(s.grandTotalCents)}</dd>
                <dt>Paid</dt>
                <dd>{money(s.paidCents)}</dd>
                {s.status !== 'CANCELLED' && (
                  <>
                    <dt className="bill__due">Balance</dt>
                    <dd className="bill__due">{money(s.balanceCents)}</dd>
                  </>
                )}
              </dl>
            )}
          </article>
        );
      })}
    </div>
  );
}
