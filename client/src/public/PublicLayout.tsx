import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { LogIn, Mail, MapPin, Menu, Phone, X } from 'lucide-react';
import { Logo } from '../components/Logo';
import { APP_NAME, APP_SHORT } from '../lib/config';

const NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/features', label: 'Features' },
  { to: '/services', label: 'Services' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

export function PublicLayout() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  // New page: close the mobile menu and start at the top.
  useEffect(() => {
    setOpen(false);
    window.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="site">
      <a href="#main" className="sr-only">
        Skip to content
      </a>
      <header className="topbar">
        <div className="container">
          <div className="topbar__inner">
            <Logo />
            <nav className="nav" aria-label="Main">
              {NAV.map((n) => (
                <NavLink key={n.to} to={n.to} end={n.end}>
                  {n.label}
                </NavLink>
              ))}
            </nav>
            <div className="topbar__cta">
              <Link to="/login" className="btn btn--outline">
                <LogIn size={17} /> Sign in
              </Link>
              <Link to="/contact" className="btn btn--primary">
                Book a demo
              </Link>
            </div>
            <button
              className="menu-btn"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls="mobile-nav"
              aria-label={open ? 'Close menu' : 'Open menu'}
            >
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
          {open && (
            <nav id="mobile-nav" className="mobile-nav" aria-label="Main">
              {NAV.map((n) => (
                <NavLink key={n.to} to={n.to} end={n.end}>
                  {n.label}
                </NavLink>
              ))}
              <Link to="/login" className="btn">
                <LogIn size={17} /> Sign in
              </Link>
              <Link to="/contact" className="btn btn--primary">
                Book a demo
              </Link>
            </nav>
          )}
        </div>
      </header>

      <main id="main" className="site__main">
        <Outlet />
      </main>

      <footer className="footer">
        <div className="container">
          <div className="footer__grid">
            <div>
              <Logo />
              <p className="footer__about">
                {APP_SHORT} brings reservations, front desk, housekeeping, billing and reports together, so your team
                spends less time on screens and more time with guests.
              </p>
            </div>
            <div>
              <h4>Product</h4>
              <ul>
                <li>
                  <Link to="/features">Features</Link>
                </li>
                <li>
                  <Link to="/services">Services &amp; plans</Link>
                </li>
                <li>
                  <Link to="/login">Sign in</Link>
                </li>
              </ul>
            </div>
            <div>
              <h4>Company</h4>
              <ul>
                <li>
                  <Link to="/about">About us</Link>
                </li>
                <li>
                  <Link to="/contact">Contact</Link>
                </li>
                <li>
                  <Link to="/contact">Request a demo</Link>
                </li>
              </ul>
            </div>
            <div>
              <h4>Get in touch</h4>
              <ul className="footer__contact">
                <li>
                  <Mail size={16} /> <a href="mailto:hello@hms.com">hello@hms.com</a>
                </li>
                <li>
                  <Phone size={16} /> <a href="tel:+923001234567">+92 300 1234567</a>
                </li>
                <li>
                  <MapPin size={16} /> <span>Blue Area, Islamabad, Pakistan</span>
                </li>
              </ul>
            </div>
          </div>
          <div className="footer__bottom">
            <span>
              © {new Date().getFullYear()} {APP_NAME} ({APP_SHORT}). All rights reserved.
            </span>
            <span>Made for hotels, guest houses and resorts.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
