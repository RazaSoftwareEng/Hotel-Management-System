import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { formatMoney, type RoomStatus } from '@hotel/shared';
import { formatDate, labelOf } from '../lib/forms';

/** Track an element's width so charts draw in real pixels (crisp 2px lines, accurate hover). */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry!.contentRect.width)));
    ro.observe(el);
    setWidth(Math.floor(el.getBoundingClientRect().width));
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

const compactMoney = (cents: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 }).format(
    cents / 100,
  );

/** Round a tick step to 1, 2, 2.5 or 5 × a power of ten. */
function niceStep(raw: number) {
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * pow;
}

/* ------------------------------------------------------------------ */
/* Revenue area chart (single series, crosshair + tooltip)             */
/* ------------------------------------------------------------------ */

export function RevenueChart({
  data,
}: {
  data: { date: string; revenueCents: number; occupancyRate: number }[];
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const height = 260;
  const pad = { top: 12, right: 12, bottom: 28, left: 52 };
  const w = Math.max(0, width - pad.left - pad.right);
  const h = height - pad.top - pad.bottom;

  const peak = Math.max(...data.map((d) => d.revenueCents), 1);
  const step = niceStep(peak / 4);
  const max = Math.ceil((peak * 1.05) / step) * step;
  const ticks = Array.from({ length: Math.round(max / step) + 1 }, (_, i) => i * step);
  const x = (i: number) => pad.left + (data.length <= 1 ? 0 : (i / (data.length - 1)) * w);
  const y = (v: number) => pad.top + h - (v / max) * h;

  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.revenueCents).toFixed(1)}`).join(' ');
  const area = `${line} L${x(data.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`;
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(w / 70))));

  function onMove(e: PointerEvent<SVGRectElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const rel = (e.clientX - rect.left) / rect.width;
    setHover(Math.max(0, Math.min(data.length - 1, Math.round(rel * (data.length - 1)))));
  }

  const hp = hover !== null ? data[hover] : null;

  return (
    <div className="chart" ref={ref}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label="Daily revenue line chart">
          <defs>
            <linearGradient id="rev-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--series-1)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--series-1)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.left} x2={pad.left + w} y1={y(t)} y2={y(t)} className={t === 0 ? 'chart__axis' : 'chart__grid'} />
              <text x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="chart__tick">
                {compactMoney(t)}
              </text>
            </g>
          ))}
          {data.map((d, i) =>
            (i % labelEvery === 0 && data.length - 1 - i >= labelEvery / 2) || i === data.length - 1 ? (
              <text key={d.date} x={x(i)} y={height - 8} textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'} className="chart__tick">
                {new Date(`${d.date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}
              </text>
            ) : null,
          )}
          <path d={area} fill="url(#rev-fill)" />
          <path d={line} fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {hp && hover !== null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={pad.top + h} className="chart__crosshair" />
              <circle cx={x(hover)} cy={y(hp.revenueCents)} r={5} fill="var(--series-1)" stroke="var(--surface)" strokeWidth={2} />
            </g>
          )}
          <rect
            x={pad.left}
            y={pad.top}
            width={w}
            height={h}
            fill="transparent"
            onPointerMove={onMove}
            onPointerLeave={() => setHover(null)}
          />
        </svg>
      )}
      {hp && hover !== null && (
        <div
          className="chart__tooltip"
          style={{
            left: Math.min(Math.max(x(hover), 80), width - 80),
            top: Math.max(0, y(hp.revenueCents) - 74),
          }}
        >
          <b>{formatDate(hp.date)}</b>
          <span>
            Revenue <strong>{formatMoney(hp.revenueCents)}</strong>
          </span>
          <span>
            Occupancy <strong>{Math.round(hp.occupancyRate * 100)}%</strong>
          </span>
        </div>
      )}
      <table className="sr-only">
        <caption>Daily revenue and occupancy</caption>
        <thead>
          <tr>
            <th>Date</th>
            <th>Revenue</th>
            <th>Occupancy</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.date}>
              <td>{d.date}</td>
              <td>{formatMoney(d.revenueCents)}</td>
              <td>{Math.round(d.occupancyRate * 100)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Room status: one segmented bar + legend list with counts            */
/* ------------------------------------------------------------------ */

/** Categorical slots in fixed order (identity, not status). */
const ROOM_STATUS_ORDER: RoomStatus[] = ['OCCUPIED', 'AVAILABLE', 'CLEANING', 'MAINTENANCE', 'OUT_OF_SERVICE'];

export function RoomStatusChart({ data }: { data: { status: RoomStatus; count: number }[] }) {
  const [hover, setHover] = useState<RoomStatus | null>(null);
  const rows = ROOM_STATUS_ORDER.map((s, i) => ({ status: s, slot: i + 1, count: data.find((d) => d.status === s)?.count ?? 0 }));
  const total = rows.reduce((n, r) => n + r.count, 0) || 1;

  return (
    <div>
      <div className="segbar" role="img" aria-label={rows.map((r) => `${labelOf(r.status)} ${r.count}`).join(', ')}>
        {rows
          .filter((r) => r.count > 0)
          .map((r) => (
            <span
              key={r.status}
              className={`segbar__seg${hover && hover !== r.status ? ' is-dim' : ''}`}
              style={{ flexGrow: r.count, background: `var(--series-${r.slot})` }}
              onPointerEnter={() => setHover(r.status)}
              onPointerLeave={() => setHover(null)}
              title={`${labelOf(r.status)}: ${r.count} rooms (${Math.round((r.count / total) * 100)}%)`}
            />
          ))}
      </div>
      <ul className="legend-list">
        {rows.map((r) => (
          <li
            key={r.status}
            className={hover && hover !== r.status ? 'is-dim' : ''}
            onPointerEnter={() => setHover(r.status)}
            onPointerLeave={() => setHover(null)}
          >
            <span className="legend-swatch" style={{ background: `var(--series-${r.slot})` }} />
            <span className="legend-list__label">{labelOf(r.status)}</span>
            <span className="legend-list__value">{r.count}</span>
            <span className="legend-list__pct">{Math.round((r.count / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Booking sources: horizontal bars, one hue, value labels             */
/* ------------------------------------------------------------------ */

export function SourceBars({ data }: { data: { source: string; bookings: number }[] }) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(...data.map((d) => d.bookings), 1);
  const total = data.reduce((n, d) => n + d.bookings, 0) || 1;
  return (
    <ul className="hbars">
      {data.map((d) => (
        <li
          key={d.source}
          className={hover && hover !== d.source ? 'is-dim' : ''}
          onPointerEnter={() => setHover(d.source)}
          onPointerLeave={() => setHover(null)}
        >
          <div className="hbars__top">
            <span>{d.source}</span>
            <span className="hbars__value">
              {d.bookings} <small>· {Math.round((d.bookings / total) * 100)}%</small>
            </span>
          </div>
          <div className="hbars__track">
            <span className="hbars__fill" style={{ width: `${(d.bookings / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
