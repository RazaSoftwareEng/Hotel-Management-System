import { Link } from 'react-router';
import {
  ArrowRight,
  BarChart3,
  BedDouble,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { APP_SHORT } from '../lib/config';

const FEATURES = [
  { icon: CalendarCheck, title: 'Reservations', text: 'Take bookings from your website, phone and OTAs in one calendar — no double bookings.' },
  { icon: BedDouble, title: 'Front desk', text: 'Check guests in and out in seconds, assign rooms and see who is arriving today.' },
  { icon: ClipboardList, title: 'Housekeeping', text: 'Live room status, cleaning tasks and maintenance tickets your team can update from a phone.' },
  { icon: CreditCard, title: 'Billing & invoices', text: 'Folios, taxes, discounts and printable invoices, with every payment recorded.' },
  { icon: BarChart3, title: 'Reports', text: 'Occupancy, ADR, RevPAR and revenue by channel — updated as bookings happen.' },
  { icon: ShieldCheck, title: 'Roles & security', text: 'Give each person only the access they need, with secure sign-in for every staff account.' },
];

const TESTIMONIALS = [
  { name: 'Usman Tariq', role: 'GM, Lakeview Resort', initials: 'UT', text: 'Check-in time dropped from ten minutes to under three. The front desk finally has everything on one screen.' },
  { name: 'Sarah Mitchell', role: 'Owner, Harbour Inn', initials: 'SM', text: 'We stopped double bookings completely in the first month. The occupancy reports alone paid for it.' },
  { name: 'Imran Qureshi', role: 'Ops Manager, City Suites', initials: 'IQ', text: 'Housekeeping updates rooms from their phones, so reception always knows which rooms are ready.' },
];

export function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="container hero__grid">
          <div>
            <span className="eyebrow">
              <Sparkles size={14} /> All-in-one hotel software
            </span>
            <h1>
              Run your whole hotel <span>from one place</span>
            </h1>
            <p className="hero__lead">
              {APP_SHORT} is a modern hotel management system for reservations, front desk, housekeeping, billing and
              reports. Simple enough for day one, powerful enough to grow with you.
            </p>
            <div className="hero__actions">
              <Link to="/contact" className="btn btn--primary btn--lg">
                Book a free demo <ArrowRight size={18} />
              </Link>
              <Link to="/features" className="btn btn--lg">
                Explore features
              </Link>
            </div>
            <div className="hero__trust">
              <span>
                <CheckCircle2 size={16} /> Free setup &amp; training
              </span>
              <span>
                <CheckCircle2 size={16} /> Works on any device
              </span>
              <span>
                <CheckCircle2 size={16} /> 24/7 support
              </span>
            </div>
          </div>
          <ProductPreview />
        </div>
      </section>

      <section className="logos" aria-label="Hotels using HMS">
        <div className="container">
          <p>Trusted by hotels, resorts and guest houses</p>
          <div className="logos__row">
            <span>Lakeview Resort</span>
            <span>Harbour Inn</span>
            <span>City Suites</span>
            <span>Pearl Residency</span>
            <span>Mountain Lodge</span>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="stats-band">
            <Stat value="500+" label="Properties onboard" />
            <Stat value="1.2M" label="Bookings managed" />
            <Stat value="35%" label="Faster check-ins" />
            <Stat value="99.9%" label="Uptime" />
          </div>
        </div>
      </section>

      <section className="section section--alt">
        <div className="container">
          <div className="section__head">
            <span className="eyebrow">Features</span>
            <h2>Everything your hotel needs, nothing it doesn't</h2>
            <p>Every department works from the same live data, so nothing falls through the cracks.</p>
          </div>
          <div className="grid-cards">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <article key={title} className="feature-card">
                <span className="icon-box">
                  <Icon size={22} />
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
          <p style={{ textAlign: 'center', marginTop: '2rem' }}>
            <Link to="/features" className="btn">
              See all features <ArrowRight size={16} />
            </Link>
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container split">
          <div>
            <span className="eyebrow">Front desk</span>
            <h2>Today at a glance, the moment you sign in</h2>
            <p>
              Arrivals, departures, room status and pending requests appear on one dashboard. Your team knows exactly
              what to do next.
            </p>
            <ul className="check-list">
              <li>
                <CheckCircle2 size={20} /> One-click check-in and check-out
              </li>
              <li>
                <CheckCircle2 size={20} /> Rooms move to cleaning automatically after check-out
              </li>
              <li>
                <CheckCircle2 size={20} /> Guest history, notes and preferences in one profile
              </li>
            </ul>
            <Link to="/login" className="btn btn--primary">
              Try the demo dashboard <ArrowRight size={16} />
            </Link>
          </div>
          <div className="visual-card" aria-hidden="true">
            <VisualRow initials="ET" name="Emma Thompson" meta="Room 204 · Deluxe King · 3 nights" badge="Checked in" kind="checked_in" />
            <VisualRow initials="HS" name="Hamza Sheikh" meta="Room 310 · Executive Suite · 2 nights" badge="Arriving 15:30" kind="expected" />
            <VisualRow initials="LM" name="Lucas Martin" meta="Room 118 · Standard Twin · 5 nights" badge="Arriving 16:00" kind="expected" />
            <VisualRow initials="OB" name="Olivia Brown" meta="Room 207 · Deluxe King" badge="Checked out" kind="checked_out" />
          </div>
        </div>
      </section>

      <section className="section section--alt">
        <div className="container">
          <div className="section__head">
            <span className="eyebrow">How it works</span>
            <h2>Live in days, not months</h2>
          </div>
          <div className="steps">
            <div className="step">
              <h3>Tell us about your property</h3>
              <p>Rooms, rates, taxes and staff. We set it all up for you.</p>
            </div>
            <div className="step">
              <h3>We move your data</h3>
              <p>Existing bookings and guest lists are imported, so nothing is lost.</p>
            </div>
            <div className="step">
              <h3>Your team gets trained</h3>
              <p>Short, role-based sessions for reception, housekeeping and managers.</p>
            </div>
            <div className="step">
              <h3>Go live with support</h3>
              <p>We are on call during your first week and 24/7 after that.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section__head">
            <span className="eyebrow">Testimonials</span>
            <h2>Hoteliers love working with {APP_SHORT}</h2>
          </div>
          <div className="grid-cards">
            {TESTIMONIALS.map((t) => (
              <figure key={t.name} className="quote" style={{ margin: 0 }}>
                <div className="stars" aria-label="5 out of 5 stars">
                  {Array.from({ length: 5 }, (_, i) => (
                    <Star key={i} size={16} fill="currentColor" />
                  ))}
                </div>
                <blockquote style={{ margin: 0 }}>
                  <p>“{t.text}”</p>
                </blockquote>
                <figcaption className="person">
                  <span className="avatar">{t.initials}</span>
                  <span>
                    <b>{t.name}</b>
                    <small>{t.role}</small>
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="cta">
            <h2>Ready to simplify your hotel operations?</h2>
            <p>See {APP_SHORT} with your own rooms and rates in a free 30-minute demo. No commitment.</p>
            <div className="cta__actions">
              <Link to="/contact" className="btn btn--light btn--lg">
                Book a free demo
              </Link>
              <Link to="/services" className="btn btn--outline-light btn--lg">
                View plans
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="stats-band__item">
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}

function VisualRow({ initials, name, meta, badge, kind }: { initials: string; name: string; meta: string; badge: string; kind: string }) {
  return (
    <div className="visual-row">
      <span className="avatar">{initials}</span>
      <div className="visual-row__main">
        <b>{name}</b>
        <small>{meta}</small>
      </div>
      <span className={`badge badge--${kind}`}>{badge}</span>
    </div>
  );
}

/** Decorative product screenshot built from HTML, so it stays sharp and themes with the page. */
function ProductPreview() {
  const bars = [52, 61, 58, 70, 66, 82, 90, 74, 69, 77, 85, 93];
  return (
    <div style={{ position: 'relative' }} aria-hidden="true">
      <div className="preview">
        <div className="preview__bar">
          <i />
          <i />
          <i />
        </div>
        <div className="preview__stats">
          <div className="preview__stat">
            <small>Occupancy</small>
            <b>86%</b>
          </div>
          <div className="preview__stat">
            <small>Revenue today</small>
            <b>Rs 1.84M</b>
          </div>
          <div className="preview__stat">
            <small>Arrivals</small>
            <b>24</b>
          </div>
        </div>
        <div className="preview__chart">
          <div className="preview__chart-title">
            <span>Revenue, last 12 days</span>
            <span>+12%</span>
          </div>
          <svg viewBox="0 0 240 70" width="100%" height="90">
            {bars.map((h, i) => (
              <rect key={i} x={i * 20 + 3} y={70 - h * 0.7} width={14} height={h * 0.7} rx={3} fill="var(--primary)" opacity={i === bars.length - 1 ? 1 : 0.35 + i * 0.04} />
            ))}
          </svg>
        </div>
        <div className="preview__rows">
          <div className="preview__row">
            <span>Room 204 · Emma T.</span>
            <span className="badge badge--checked_in">Checked in</span>
          </div>
          <div className="preview__row">
            <span>Room 310 · Hamza S.</span>
            <span className="badge badge--expected">Arriving</span>
          </div>
        </div>
      </div>
      <div className="floating-card floating-card--a">
        <span className="icon-circle">
          <CheckCircle2 size={18} />
        </span>
        <span>
          <b>Booking confirmed</b>
          <span className="muted small">HMS-7KQ2PA · 3 nights</span>
        </span>
      </div>
      <div className="floating-card floating-card--b">
        <span className="icon-circle" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
          <Users size={18} />
        </span>
        <span>
          <b>128 guests</b>
          <span className="muted small">in house tonight</span>
        </span>
      </div>
    </div>
  );
}
