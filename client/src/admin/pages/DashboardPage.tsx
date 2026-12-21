import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDownRight,
  ArrowUpRight,
  BedDouble,
  CalendarCheck,
  DollarSign,
  LogIn,
  LogOut,
  RefreshCw,
  Star,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import { type GuestMovement } from '@hotel/shared';
import { money } from '../../lib/money';
import { USE_MOCK } from '../../lib/config';
import { dashboard, reservations } from '../../lib/services/hms';
import { useAuth } from '../auth';
import { initials, useAction } from '../kit';
import { RevenueChart, RoomStatusChart, SourceBars } from '../charts';

const wholeMoney = (cents: number) => money(cents, { whole: true });

const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export function DashboardPage() {
  const { user } = useAuth();
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: dashboard.getOverview,
  });
  const [range, setRange] = useState<7 | 30>(30);

  if (isLoading) return <DashboardSkeleton />;
  if (error || !data) {
    return (
      <div className="alert alert--error" role="alert">
        Could not load the dashboard. {error?.message}
        <button className="btn btn--sm" onClick={() => refetch()}>
          Try again
        </button>
      </div>
    );
  }

  const { kpis } = data;
  const series = data.revenueSeries.slice(-range);
  const periodRevenue = series.reduce((n, d) => n + d.revenueCents, 0);
  const totalRooms = data.roomStatus.reduce((n, r) => n + r.count, 0);
  const hk = data.housekeeping;
  const hkTotal = hk.done + hk.inProgress + hk.pending;

  return (
    <div className="dash">
      <div className="dash__head">
        <div>
          <h1>
            {greeting()}, {user?.name.split(' ')[0]} 👋
          </h1>
          <p className="muted">Here is what is happening at {data.hotelName} today.</p>
        </div>
        <div className="dash__head-actions">
          {USE_MOCK && <span className="badge badge--info">Sample data</span>}
          <button className="btn btn--sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw size={15} className={isFetching ? 'spin' : ''} /> Refresh
          </button>
        </div>
      </div>

      <section className="kpis" aria-label="Key figures">
        <Kpi icon={BedDouble} label="Occupancy tonight" value={`${Math.round(kpis.occupancyRate * 100)}%`} delta={kpis.occupancyDeltaPts} unit=" pts" />
        <Kpi icon={DollarSign} label="Revenue today" value={money(kpis.revenueTodayCents)} delta={kpis.revenueDeltaPct} unit="%" />
        <Kpi icon={TrendingUp} label="ADR (avg. daily rate)" value={money(kpis.adrCents)} delta={kpis.adrDeltaPct} unit="%" />
        <Kpi icon={CalendarCheck} label="RevPAR" value={money(kpis.revparCents)} delta={kpis.revparDeltaPct} unit="%" />
      </section>

      <div className="dash__grid">
        <section className="card dash__wide">
          <header className="card__head">
            <div>
              <h2>Revenue</h2>
              <p className="muted small">
                {money(periodRevenue)} in the last {range} days
              </p>
            </div>
            <div className="seg-control" role="group" aria-label="Time range">
              {([7, 30] as const).map((r) => (
                <button key={r} aria-pressed={range === r} onClick={() => setRange(r)}>
                  {r} days
                </button>
              ))}
            </div>
          </header>
          <RevenueChart data={series} />
        </section>

        <section className="card">
          <header className="card__head">
            <div>
              <h2>Room status</h2>
              <p className="muted small">{totalRooms} rooms in total</p>
            </div>
          </header>
          <RoomStatusChart data={data.roomStatus} />
        </section>

        <MovementsCard initial={data.movements} />

        <section className="card">
          <header className="card__head">
            <div>
              <h2>Booking sources</h2>
              <p className="muted small">This month</p>
            </div>
          </header>
          <SourceBars data={data.bookingSources} />
        </section>

        <section className="card">
          <header className="card__head">
            <div>
              <h2>Housekeeping</h2>
              <p className="muted small">{Math.round((hk.done / hkTotal) * 100)}% of today's rooms done</p>
            </div>
          </header>
          <div className="progress" role="img" aria-label={`${hk.done} done, ${hk.inProgress} in progress, ${hk.pending} pending`}>
            <span style={{ flexGrow: hk.done, background: 'var(--series-1)' }} />
            <span style={{ flexGrow: hk.inProgress, background: 'var(--series-2)' }} />
            <span style={{ flexGrow: hk.pending, background: 'var(--track)' }} />
          </div>
          <ul className="legend-list">
            <li>
              <span className="legend-swatch" style={{ background: 'var(--series-1)' }} />
              <span className="legend-list__label">Done</span>
              <span className="legend-list__value">{hk.done}</span>
            </li>
            <li>
              <span className="legend-swatch" style={{ background: 'var(--series-2)' }} />
              <span className="legend-list__label">In progress</span>
              <span className="legend-list__value">{hk.inProgress}</span>
            </li>
            <li>
              <span className="legend-swatch legend-swatch--empty" />
              <span className="legend-list__label">Pending</span>
              <span className="legend-list__value">{hk.pending}</span>
            </li>
          </ul>
        </section>

        <section className="card dash__wide">
          <header className="card__head">
            <div>
              <h2>Recent bookings</h2>
              <p className="muted small">Latest reservations across all channels</p>
            </div>
          </header>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Guest</th>
                  <th>Room · channel</th>
                  <th>Stay</th>
                  <th className="num">Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.recentBookings.map((b) => (
                  <tr key={b.reference}>
                    <td>
                      <span className="cell-person">
                        <span className="avatar avatar--sm">{initials(b.guest)}</span>
                        <span>
                          {b.guest}
                          <small className="mono muted">{b.reference}</small>
                        </span>
                      </span>
                    </td>
                    <td className="nowrap">
                      {b.roomType}
                      <small className="cell-sub">{b.channel}</small>
                    </td>
                    <td className="nowrap">
                      {shortDate(b.checkIn)} – {shortDate(b.checkOut)}
                    </td>
                    <td className="num">{wholeMoney(b.totalCents)}</td>
                    <td>
                      <span className={`badge badge--${b.status}`}>{b.status[0]!.toUpperCase() + b.status.slice(1)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <header className="card__head">
            <div>
              <h2>Guest satisfaction</h2>
              <p className="muted small">{data.satisfaction.reviews.toLocaleString()} reviews</p>
            </div>
          </header>
          <div className="rating">
            <b>{data.satisfaction.score.toFixed(1)}</b>
            <div>
              <Stars value={data.satisfaction.score} />
              <span className="muted small">out of 5</span>
            </div>
          </div>
          <ul className="reviews">
            {data.satisfaction.recent.map((r) => (
              <li key={r.guest}>
                <div className="reviews__top">
                  <b>{r.guest}</b>
                  <Stars value={r.rating} size={13} />
                </div>
                <p>{r.text}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function Kpi({ icon: Icon, label, value, delta, unit }: { icon: LucideIcon; label: string; value: string; delta: number; unit: string }) {
  const up = delta >= 0;
  return (
    <div className="kpi">
      <div className="kpi__top">
        <span className="kpi__label">{label}</span>
        <span className="kpi__icon">
          <Icon size={18} />
        </span>
      </div>
      <b className="kpi__value">{value}</b>
      <span className={`kpi__delta ${up ? 'is-up' : 'is-down'}`}>
        {up ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />}
        {up ? '+' : ''}
        {delta.toFixed(1)}
        {unit}
        <span className="muted"> vs last week</span>
      </span>
    </div>
  );
}

function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="stars" aria-label={`${value} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} size={size} fill={i < Math.round(value) ? 'currentColor' : 'none'} />
      ))}
    </span>
  );
}

const MOVEMENT_LABEL: Record<GuestMovement['status'], string> = {
  expected: 'Expected',
  checked_in: 'Checked in',
  checked_out: 'Checked out',
  late: 'Late',
};

function MovementsCard({ initial }: { initial: GuestMovement[] }) {
  const items = initial;
  const [tab, setTab] = useState<'arrival' | 'departure'>('arrival');
  const act = useAction(
    ({ id, status }: { id: string; status: 'CHECKED_IN' | 'CHECKED_OUT' }) => reservations.setStatus(id, status),
    (r, a) => (a.status === 'CHECKED_IN' ? `${r.guest.name} checked in to room ${r.room.number}` : `${r.guest.name} checked out`),
  );

  const list = items.filter((m) => m.type === tab);
  const arrivals = items.filter((m) => m.type === 'arrival').length;
  const departures = items.length - arrivals;


  return (
    <section className="card">
      <header className="card__head">
        <div>
          <h2>Today's guests</h2>
          <p className="muted small">
            {arrivals} arrivals · {departures} departures
          </p>
        </div>
      </header>
      <div className="tabs-inline" role="tablist">
        <button role="tab" aria-selected={tab === 'arrival'} onClick={() => setTab('arrival')}>
          <LogIn size={15} /> Arrivals
        </button>
        <button role="tab" aria-selected={tab === 'departure'} onClick={() => setTab('departure')}>
          <LogOut size={15} /> Departures
        </button>
      </div>
      {list.length === 0 && <p className="muted small">No {tab === 'arrival' ? 'arrivals' : 'departures'} today.</p>}
      <ul className="moves">
        {list.map((m) => (
          <li key={m.id}>
            <span className="avatar avatar--sm">{initials(m.guest)}</span>
            <div className="moves__main">
              <span className="moves__name">
                <b>{m.guest}</b>
                <span className={`badge badge--${m.status}`}>{MOVEMENT_LABEL[m.status]}</span>
              </span>
              <span className="muted small">
                Room {m.room} · {m.roomType} · {m.time}
              </span>
            </div>
            {m.type === 'arrival' && (m.status === 'expected' || m.status === 'late') && (
              <button className="btn btn--sm btn--primary" disabled={act.isPending} onClick={() => act.mutate({ id: m.id, status: 'CHECKED_IN' })}>
                Check in
              </button>
            )}
            {m.type === 'departure' && m.status === 'expected' && (
              <button className="btn btn--sm" disabled={act.isPending} onClick={() => act.mutate({ id: m.id, status: 'CHECKED_OUT' })}>
                Check out
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function DashboardSkeleton() {
  return (
    <div className="dash" aria-busy="true" aria-label="Loading dashboard">
      <div className="skeleton" style={{ height: 56, width: 320 }} />
      <div className="kpis">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="kpi skeleton" style={{ height: 126 }} />
        ))}
      </div>
      <div className="dash__grid">
        <div className="card skeleton dash__wide" style={{ height: 340 }} />
        <div className="card skeleton" style={{ height: 340 }} />
      </div>
    </div>
  );
}
