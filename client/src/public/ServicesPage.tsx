import { Link } from 'react-router';
import {
  ArrowRight,
  CheckCircle2,
  Cloud,
  DatabaseZap,
  GraduationCap,
  Headphones,
  Plug,
  Settings2,
} from 'lucide-react';
import { PageHero } from './PageHero';

const SERVICES = [
  { icon: Settings2, title: 'Setup & configuration', text: 'We configure rooms, rate plans, taxes, invoices and staff accounts so you start ready.' },
  { icon: DatabaseZap, title: 'Data migration', text: 'Bookings, guests and history moved from spreadsheets or your old system, checked twice.' },
  { icon: GraduationCap, title: 'Staff training', text: 'Hands-on sessions for each role, plus short videos your new hires can watch anytime.' },
  { icon: Headphones, title: '24/7 support', text: 'Real people on chat, email and phone, any time of day. Average first response under 10 minutes.' },
  { icon: Plug, title: 'Integrations', text: 'Connect OTAs, payment gateways, door locks and accounting tools.' },
  { icon: Cloud, title: 'Secure cloud hosting', text: 'Daily backups, encrypted connections and monitoring. Nothing to install or maintain.' },
];

const PLANS = [
  {
    name: 'Starter',
    price: 'Rs 9,999',
    note: 'For guest houses up to 15 rooms',
    points: ['Reservations & front desk', 'Housekeeping', 'Billing & invoices', 'Email support'],
    featured: false,
  },
  {
    name: 'Professional',
    price: 'Rs 24,999',
    note: 'For hotels up to 100 rooms',
    points: ['Everything in Starter', 'Online booking engine', 'Channel manager', 'Advanced reports', '24/7 priority support'],
    featured: true,
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    note: 'For groups and large properties',
    points: ['Everything in Professional', 'Multi-property dashboard', 'Custom integrations', 'Dedicated account manager'],
    featured: false,
  },
];

const FAQ = [
  { q: 'How long does setup take?', a: 'Most properties go live within 3–7 days. Larger hotels with complex rates may take up to two weeks.' },
  { q: 'Can you move our existing bookings?', a: 'Yes. Data migration is included in every plan. We import future bookings, guest records and room setup.' },
  { q: 'Do we need to install anything?', a: 'No. HMS runs in the browser on any computer, tablet or phone.' },
  { q: 'Is there a contract?', a: 'Plans are month-to-month. You can cancel any time and export your data.' },
];

export function ServicesPage() {
  return (
    <>
      <PageHero title="Services that get you live, fast" crumb="Services">
        Software is only half the job. Our team handles setup, migration, training and support, so you can focus on
        your guests.
      </PageHero>

      <section className="section">
        <div className="container">
          <div className="grid-cards">
            {SERVICES.map(({ icon: Icon, title, text }) => (
              <article key={title} className="feature-card">
                <span className="icon-box">
                  <Icon size={22} />
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--alt">
        <div className="container">
          <div className="section__head">
            <span className="eyebrow">Plans</span>
            <h2>Simple, transparent pricing</h2>
            <p>Every plan includes setup, data migration and training. Prices are per property, per month.</p>
          </div>
          <div className="grid-cards">
            {PLANS.map((p) => (
              <article key={p.name} className={`plan${p.featured ? ' plan--featured' : ''}`}>
                <div>
                  {p.featured && <span className="eyebrow" style={{ marginBottom: '0.5rem' }}>Most popular</span>}
                  <h3 style={{ marginBottom: '0.25rem' }}>{p.name}</h3>
                  <p className="muted small" style={{ margin: 0 }}>
                    {p.note}
                  </p>
                </div>
                <div className="plan__price">
                  {p.price}
                  {p.price !== 'Custom' && <small> /month</small>}
                </div>
                <ul className="check-list">
                  {p.points.map((pt) => (
                    <li key={pt}>
                      <CheckCircle2 size={18} /> {pt}
                    </li>
                  ))}
                </ul>
                <Link to="/contact" className={`btn${p.featured ? ' btn--primary' : ''}`}>
                  {p.price === 'Custom' ? 'Talk to sales' : 'Get started'}
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section__head">
            <span className="eyebrow">FAQ</span>
            <h2>Common questions</h2>
          </div>
          <div className="faq">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="cta">
            <h2>Not sure which plan fits?</h2>
            <p>Tell us about your property and we will recommend the right setup. It takes two minutes.</p>
            <div className="cta__actions">
              <Link to="/contact" className="btn btn--light btn--lg">
                Contact us <ArrowRight size={18} />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
