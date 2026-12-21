import { Link } from 'react-router';
import { ArrowRight, HeartHandshake, Lightbulb, ShieldCheck, Target } from 'lucide-react';
import { APP_NAME, APP_SHORT } from '../lib/config';
import { PageHero } from './PageHero';

const VALUES = [
  { icon: HeartHandshake, title: 'Hospitality first', text: 'We design every screen around the guest experience, not around the software.' },
  { icon: Lightbulb, title: 'Keep it simple', text: 'If a new receptionist cannot learn it in an hour, we have not finished the job.' },
  { icon: ShieldCheck, title: 'Trust & security', text: 'Guest data is protected with secure sign-in, encryption and daily backups.' },
  { icon: Target, title: 'Results you can see', text: 'Faster check-ins, fewer mistakes and clearer numbers for owners.' },
];

const TIMELINE = [
  { year: '2021', text: `${APP_SHORT} started as an internal tool for a 20-room family hotel in Islamabad.` },
  { year: '2022', text: 'Opened to other properties; added housekeeping and billing modules.' },
  { year: '2024', text: 'Launched the online booking engine and channel manager.' },
  { year: '2026', text: 'Over 500 properties across the region run their day on HMS.' },
];

const TEAM = [
  { name: 'Ali Raza', role: 'Founder & CEO', initials: 'AR' },
  { name: 'Ayesha Khan', role: 'Head of Product', initials: 'AK' },
  { name: 'Omar Farooq', role: 'Lead Engineer', initials: 'OF' },
  { name: 'Mariam Siddiqui', role: 'Customer Success', initials: 'MS' },
];

export function AboutPage() {
  return (
    <>
      <PageHero title="Built by people who know hotels" crumb="About">
        {APP_NAME} exists to give independent hotels the same tools as the big chains, without the complexity or cost.
      </PageHero>

      <section className="section">
        <div className="container split">
          <div>
            <span className="eyebrow">Our story</span>
            <h2>From one front desk to hundreds</h2>
            <p>
              We started {APP_SHORT} after watching a busy front desk juggle paper registers, spreadsheets and three
              different booking sites. Double bookings, lost requests and late-night reconciliations were normal.
            </p>
            <p>
              So we built one system where every booking, room and payment lives together, and kept it simple enough
              for anyone on the team to use from day one.
            </p>
          </div>
          <div className="stats-band" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
            <div className="stats-band__item">
              <b>500+</b>
              <span>Properties</span>
            </div>
            <div className="stats-band__item">
              <b>12</b>
              <span>Countries</span>
            </div>
            <div className="stats-band__item">
              <b>4.8/5</b>
              <span>Customer rating</span>
            </div>
            <div className="stats-band__item">
              <b>24/7</b>
              <span>Support</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section section--alt">
        <div className="container">
          <div className="section__head">
            <span className="eyebrow">Our values</span>
            <h2>What guides our work</h2>
          </div>
          <div className="grid-cards">
            {VALUES.map(({ icon: Icon, title, text }) => (
              <article key={title} className="feature-card">
                <span className="icon-box icon-box--accent">
                  <Icon size={22} />
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section__head">
            <span className="eyebrow">Our journey</span>
            <h2>Milestones</h2>
          </div>
          <div className="timeline">
            {TIMELINE.map((t) => (
              <div key={t.year} className="timeline__item">
                <span className="timeline__year">{t.year}</span>
                <p>{t.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--alt">
        <div className="container">
          <div className="section__head">
            <span className="eyebrow">Team</span>
            <h2>The people behind {APP_SHORT}</h2>
          </div>
          <div className="grid-cards">
            {TEAM.map((m) => (
              <div key={m.name} className="team-card">
                <span className="avatar">{m.initials}</span>
                <h3 style={{ marginBottom: '0.2rem' }}>{m.name}</h3>
                <p>{m.role}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="cta">
            <h2>Let's build a better front desk together</h2>
            <p>Talk to our team about your property. We usually reply within one business day.</p>
            <div className="cta__actions">
              <Link to="/contact" className="btn btn--light btn--lg">
                Get in touch <ArrowRight size={18} />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
