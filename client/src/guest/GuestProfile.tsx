import { useQuery } from '@tanstack/react-query';
import { Crown, Info } from 'lucide-react';
import { initials } from '../admin/kit';
import { longDate, money } from '../lib/money';
import { guestPortal } from '../lib/services/hms';

export function GuestProfile() {
  const { data: g } = useQuery({ queryKey: ['guest', 'profile'], queryFn: guestPortal.profile });
  const hotel = useQuery({ queryKey: ['guest', 'hotel'], queryFn: guestPortal.hotel });
  if (!g) return <div className="skeleton" style={{ height: 260 }} />;
  return (
    <div className="gp-stack">
      <section className="card profile-card">
        <span className="avatar avatar--lg">{initials(`${g.firstName} ${g.lastName}`)}</span>
        <h1 className="gp-h1">
          {g.firstName} {g.lastName}
        </h1>
        {g.vip && (
          <span className="badge badge--vip">
            <Crown size={12} /> VIP guest
          </span>
        )}
      </section>
      <section className="card">
        <dl className="dl">
          <dt>Email</dt>
          <dd>{g.email}</dd>
          <dt>Phone</dt>
          <dd>{g.phone || '—'}</dd>
          <dt>Country</dt>
          <dd>{g.nationality || '—'}</dd>
          <dt>Stays with us</dt>
          <dd>{g.stays}</dd>
          <dt>Total spent</dt>
          <dd>{money(g.totalSpentCents)}</dd>
          <dt>Guest since</dt>
          <dd>{longDate(g.createdAt)}</dd>
        </dl>
      </section>
      <p className="note-box note-box--info">
        <Info size={16} /> To change your details, please contact reception{hotel.data?.phone ? ` at ${hotel.data.phone}` : ''}.
      </p>
    </div>
  );
}
