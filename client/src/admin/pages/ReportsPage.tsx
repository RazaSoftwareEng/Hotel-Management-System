import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { type ReportData } from '@hotel/shared';
import { getCurrency, longDate, money } from '../../lib/money';
import { reports } from '../../lib/services/hms';
import { RevenueChart } from '../charts';
import { PageHeader, Tile } from '../kit';

const RANGES = [7, 30, 90] as const;

function downloadCsv(report: ReportData) {
  const rows = [
    ['Date', `Revenue (${getCurrency()})`, 'Occupancy %'],
    ...report.series.map((d) => [d.date, (d.revenueCents / 100).toFixed(2), (d.occupancyRate * 100).toFixed(1)]),
  ];
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `hms-report-${report.from}-to-${report.to}.csv` });
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function ReportsPage() {
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const { data, isLoading } = useQuery({ queryKey: ['admin', 'reports', days], queryFn: () => reports.get(days), placeholderData: keepPreviousData });

  return (
    <>
      <PageHeader
        title="Reports"
        subtitle={data ? `${longDate(data.from)} – ${longDate(data.to)}` : 'Performance over time'}
        actions={
          <>
            <div className="seg-control" role="group" aria-label="Period">
              {RANGES.map((r) => (
                <button key={r} aria-pressed={days === r} onClick={() => setDays(r)}>
                  {r} days
                </button>
              ))}
            </div>
            <button className="btn" onClick={() => data && downloadCsv(data)} disabled={!data}>
              <Download size={16} /> Export CSV
            </button>
          </>
        }
      />

      {isLoading || !data ? (
        <div className="skeleton" style={{ height: 480 }} />
      ) : (
        <div className="dash">
          <div className="tiles">
            <Tile label="Room revenue" value={money(data.revenueCents, { whole: true })} />
            <Tile label="Occupancy" value={`${Math.round(data.occupancyRate * 100)}%`} hint={`${data.roomNightsSold.toLocaleString()} room nights sold`} />
            <Tile label="ADR" value={money(data.adrCents)} hint="Average daily rate" />
            <Tile label="RevPAR" value={money(data.revparCents)} hint="Revenue per available room" />
          </div>
          <div className="tiles">
            <Tile label="Reservations" value={data.reservations} />
            <Tile label="Cancellations" value={data.cancellations} hint={`${data.reservations ? Math.round((data.cancellations / (data.reservations + data.cancellations)) * 100) : 0}% of bookings`} />
            <Tile label="Average stay" value={`${data.avgStayNights} nights`} />
          </div>

          <section className="card">
            <header className="card__head">
              <div>
                <h2>Daily room revenue</h2>
                <p className="muted small">Hover for occupancy on each day</p>
              </div>
            </header>
            <RevenueChart data={data.series} />
          </section>

          <div className="grid-2">
            <section className="card">
              <header className="card__head">
                <div>
                  <h2>Revenue by room type</h2>
                  <p className="muted small">Room nights in this period</p>
                </div>
              </header>
              <BarList rows={data.byRoomType.map((t) => ({ label: t.name, value: t.revenueCents, sub: `${t.nights} nights` }))} />
            </section>
            <section className="card">
              <header className="card__head">
                <div>
                  <h2>Revenue by channel</h2>
                  <p className="muted small">Where bookings come from</p>
                </div>
              </header>
              <BarList rows={data.byChannel.map((c) => ({ label: c.channel, value: c.revenueCents, sub: `${c.reservations} bookings` }))} />
            </section>
          </div>
        </div>
      )}
    </>
  );
}

function BarList({ rows }: { rows: { label: string; value: number; sub: string }[] }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  const total = rows.reduce((n, r) => n + r.value, 0) || 1;
  return (
    <ul className="hbars">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="hbars__top">
            <span>
              {r.label} <small className="muted">· {r.sub}</small>
            </span>
            <span className="hbars__value">
              {money(r.value, { whole: true })} <small>· {Math.round((r.value / total) * 100)}%</small>
            </span>
          </div>
          <div className="hbars__track">
            <span className="hbars__fill" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
