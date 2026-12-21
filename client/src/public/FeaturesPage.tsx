import { useState } from 'react';
import { Link } from 'react-router';
import {
  ArrowRight,
  BarChart3,
  BedDouble,
  Bell,
  CalendarCheck,
  CalendarRange,
  Check,
  ClipboardList,
  CreditCard,
  Globe,
  KeyRound,
  Minus,
  Smartphone,
  UserCog,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { PageHero } from './PageHero';

type Group = 'Operations' | 'Revenue' | 'Guests' | 'Team & security';

const FEATURES: { group: Group; icon: LucideIcon; title: string; text: string; points: string[] }[] = [
  {
    group: 'Operations',
    icon: CalendarRange,
    title: 'Reservation calendar',
    text: 'A drag-and-drop calendar of every room and booking.',
    points: ['Overlap protection', 'Group & block bookings', 'Color-coded booking status'],
  },
  {
    group: 'Operations',
    icon: BedDouble,
    title: 'Front desk',
    text: 'Check-in, check-out and room moves in a couple of clicks.',
    points: ["Today's arrivals & departures", 'Room assignment', 'ID & document capture'],
  },
  {
    group: 'Operations',
    icon: ClipboardList,
    title: 'Housekeeping',
    text: 'Live room status shared between reception and housekeeping.',
    points: ['Automatic "needs cleaning" after check-out', 'Task lists per attendant', 'Mobile friendly'],
  },
  {
    group: 'Operations',
    icon: Wrench,
    title: 'Maintenance',
    text: 'Log faults, take rooms out of service and track repairs.',
    points: ['Out-of-service blocking', 'Priority & due dates', 'Repair history per room'],
  },
  {
    group: 'Revenue',
    icon: CreditCard,
    title: 'Billing & folios',
    text: 'Room charges, extras, taxes and payments on one folio.',
    points: ['Split bills', 'Discounts & packages', 'Printable invoices'],
  },
  {
    group: 'Revenue',
    icon: BarChart3,
    title: 'Reports & analytics',
    text: 'The numbers owners ask for, ready when they ask.',
    points: ['Occupancy, ADR, RevPAR', 'Revenue by channel', 'Export to Excel / PDF'],
  },
  {
    group: 'Revenue',
    icon: Globe,
    title: 'Online booking engine',
    text: 'Commission-free bookings straight from your website.',
    points: ['Live availability', 'Mobile-first checkout', 'Instant confirmation email'],
  },
  {
    group: 'Guests',
    icon: Users,
    title: 'Guest profiles',
    text: 'Every stay, preference and note in one place.',
    points: ['Stay history', 'VIP & loyalty flags', 'Fast search'],
  },
  {
    group: 'Guests',
    icon: Bell,
    title: 'Notifications',
    text: 'Automatic emails and messages at the right moment.',
    points: ['Booking confirmations', 'Pre-arrival reminders', 'Thank-you & review requests'],
  },
  {
    group: 'Guests',
    icon: CalendarCheck,
    title: 'Requests & services',
    text: 'Airport pickup, late check-out and room service requests.',
    points: ['Request tracking', 'Charge to room', 'Staff assignment'],
  },
  {
    group: 'Team & security',
    icon: UserCog,
    title: 'Roles & permissions',
    text: 'Admins, managers, reception and housekeeping each see only what they need.',
    points: ['Role-based access', 'Activity log', 'Deactivate staff instantly'],
  },
  {
    group: 'Team & security',
    icon: KeyRound,
    title: 'Secure sign-in',
    text: 'Protected staff accounts and sessions.',
    points: ['Secure session cookies', 'Automatic sign-out when idle', 'Password reset by admin'],
  },
  {
    group: 'Team & security',
    icon: Smartphone,
    title: 'Any device',
    text: 'Works in the browser on desktops, tablets and phones.',
    points: ['No installation', 'Responsive layouts', 'Light & dark mode'],
  },
];

const GROUPS: ('All' | Group)[] = ['All', 'Operations', 'Revenue', 'Guests', 'Team & security'];

const COMPARE: { row: string; starter: boolean; pro: boolean; enterprise: boolean }[] = [
  { row: 'Reservations & front desk', starter: true, pro: true, enterprise: true },
  { row: 'Housekeeping & maintenance', starter: true, pro: true, enterprise: true },
  { row: 'Billing & invoices', starter: true, pro: true, enterprise: true },
  { row: 'Online booking engine', starter: false, pro: true, enterprise: true },
  { row: 'Advanced reports & exports', starter: false, pro: true, enterprise: true },
  { row: 'Channel manager (OTAs)', starter: false, pro: true, enterprise: true },
  { row: 'Multi-property dashboard', starter: false, pro: false, enterprise: true },
  { row: 'Dedicated account manager', starter: false, pro: false, enterprise: true },
];

export function FeaturesPage() {
  const [group, setGroup] = useState<(typeof GROUPS)[number]>('All');
  const shown = group === 'All' ? FEATURES : FEATURES.filter((f) => f.group === group);

  return (
    <>
      <PageHero title="Powerful features, simple to use" crumb="Features">
        Every tool your property needs to run smoothly, from the first booking to the final invoice.
      </PageHero>

      <section className="section">
        <div className="container">
          <div className="tabs" role="tablist" aria-label="Feature groups">
            {GROUPS.map((g) => (
              <button key={g} role="tab" aria-selected={group === g} onClick={() => setGroup(g)}>
                {g}
              </button>
            ))}
          </div>
          <div className="grid-cards">
            {shown.map(({ icon: Icon, title, text, points }) => (
              <article key={title} className="feature-card">
                <span className="icon-box">
                  <Icon size={22} />
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
                <ul>
                  {points.map((p) => (
                    <li key={p}>
                      <Check size={16} /> {p}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--alt">
        <div className="container">
          <div className="section__head">
            <span className="eyebrow">Compare</span>
            <h2>What is included in each plan</h2>
          </div>
          <div className="table-scroll">
            <table className="compare">
              <thead>
                <tr>
                  <th scope="col">Feature</th>
                  <th scope="col">Starter</th>
                  <th scope="col">Professional</th>
                  <th scope="col">Enterprise</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE.map((c) => (
                  <tr key={c.row}>
                    <th scope="row" style={{ fontWeight: 500 }}>
                      {c.row}
                    </th>
                    {[c.starter, c.pro, c.enterprise].map((yes, i) => (
                      <td key={i}>
                        {yes ? (
                          <Check size={18} color="var(--success)" aria-label="Included" />
                        ) : (
                          <Minus size={18} color="var(--muted)" aria-label="Not included" />
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="cta">
            <h2>See these features with your own data</h2>
            <p>We will set up a demo with your room types and rates so you can see exactly how it would work.</p>
            <div className="cta__actions">
              <Link to="/contact" className="btn btn--light btn--lg">
                Book a demo <ArrowRight size={18} />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
