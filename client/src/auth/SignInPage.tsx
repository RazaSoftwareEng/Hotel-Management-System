/**
 * One sign-in page for everyone: hotel team (Admin / Manager) and guests.
 * After sign-in each person lands in their own area automatically.
 */
import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  BedDouble,
  BriefcaseBusiness,
  ConciergeBell,
  Eye,
  EyeOff,
  Hash,
  Info,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import { guestLoginInput, loginInput } from '@hotel/shared';
import { Logo } from '../components/Logo';
import { APP_NAME, USE_MOCK } from '../lib/config';
import { errorInfo, validate, type FieldErrors } from '../lib/forms';
import { DEMO_ACCOUNTS } from '../lib/mock/auth';
import { authService } from '../lib/services';
import { guestPortal } from '../lib/services/hms';
import '../admin/admin.css';
import '../admin/admin-extra.css';
import './signin.css';

type Mode = 'staff' | 'guest';
const STAFF_SESSION = ['auth', 'session'];
const GUEST_SESSION = ['guest', 'session'];

/** Only the email is remembered on this device, never a password or token. */
const REMEMBER_KEY = 'hms.remembered-email';
const readRemembered = () => {
  try {
    return localStorage.getItem(REMEMBER_KEY) ?? '';
  } catch {
    return '';
  }
};
const saveRemembered = (email: string | null) => {
  try {
    if (email) localStorage.setItem(REMEMBER_KEY, email);
    else localStorage.removeItem(REMEMBER_KEY);
  } catch {
    /* storage blocked */
  }
};

export default function SignInPage() {
  const [params, setParams] = useSearchParams();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '';
  const initialMode: Mode = params.get('as') === 'guest' || from.startsWith('/guest') ? 'guest' : 'staff';
  const [mode, setModeState] = useState<Mode>(initialMode);
  const setMode = (m: Mode) => {
    setModeState(m);
    setParams(m === 'guest' ? { as: 'guest' } : {}, { replace: true });
  };

  const staff = useQuery({ queryKey: STAFF_SESSION, queryFn: authService.getSession, staleTime: Infinity });
  const guest = useQuery({ queryKey: GUEST_SESSION, queryFn: guestPortal.getSession, staleTime: Infinity });

  useEffect(() => {
    document.title = `Sign in · ${APP_NAME}`;
  }, []);

  // Already signed in: go straight to the right area.
  if (staff.data) return <Navigate to={from.startsWith('/admin') ? from : '/admin'} replace />;
  if (guest.data) return <Navigate to={from.startsWith('/guest') ? from : '/guest'} replace />;

  return (
    <div className="auth">
      <aside className="auth__brand">
        <div className="auth__brand-inner">
          <Logo subtitle={APP_NAME} />
          <div>
            <h2>One sign-in for your whole hotel.</h2>
            <p>Your team runs reservations, rooms and billing. Your guests order to their room and see their bill — from any phone.</p>
          </div>
          <ul className="auth__points">
            <li>
              <span>
                <BedDouble size={18} />
              </span>
              Live rooms, reservations &amp; front desk
            </li>
            <li>
              <span>
                <ConciergeBell size={18} />
              </span>
              In-room ordering with instant staff alerts
            </li>
            <li>
              <span>
                <BarChart3 size={18} />
              </span>
              Revenue, occupancy &amp; billing in PKR
            </li>
          </ul>
          <figure className="auth__quote">
            <blockquote>“Guests order from their phones and the front desk hears it straight away. No more missed calls.”</blockquote>
            <figcaption>Usman Tariq · General Manager, Lakeview Resort</figcaption>
          </figure>
        </div>
      </aside>

      <main className="auth__main">
        <div className="auth__card">
          <div className="auth__mobile-logo">
            <Logo />
          </div>
          <header className="auth__header">
            <h1>Sign in</h1>
            <p>Choose how you use {APP_NAME}.</p>
          </header>

          <div className="who" role="tablist" aria-label="I am">
            <button role="tab" aria-selected={mode === 'staff'} onClick={() => setMode('staff')}>
              <BriefcaseBusiness size={18} />
              <span>
                <b>Hotel team</b>
                <small>Admin or manager</small>
              </span>
            </button>
            <button role="tab" aria-selected={mode === 'guest'} onClick={() => setMode('guest')}>
              <User size={18} />
              <span>
                <b>Guest</b>
                <small>Staying with us</small>
              </span>
            </button>
          </div>

          {mode === 'staff' ? <StaffForm from={from} onGuest={() => setMode('guest')} /> : <GuestForm from={from} />}

          <p className="auth__footer">
            <ShieldCheck size={14} /> Secure sign-in · auto sign-out when idle
          </p>
          <Link to="/" className="auth__back">
            <ArrowLeft size={16} /> Back to website
          </Link>
        </div>
      </main>
    </div>
  );
}

/* ---------------- Hotel team ---------------- */

function StaffForm({ from, onGuest }: { from: string; onGuest: () => void }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const remembered = readRemembered();
  const [email, setEmail] = useState(remembered);
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(Boolean(remembered));
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const checkCaps = (e: KeyboardEvent<HTMLInputElement>) => setCapsLock(e.getModifierState('CapsLock'));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const r = validate(loginInput, { email, password, remember });
    if (!r.ok) return setErrors(r.errors);
    setErrors({});
    setMessage(null);
    setBusy(true);
    try {
      const session = await authService.login(r.data);
      qc.removeQueries({ queryKey: ['admin'] });
      qc.setQueryData(STAFF_SESSION, session);
      saveRemembered(remember ? r.data.email : null);
      navigate(from.startsWith('/admin') ? from : '/admin', { replace: true });
    } catch (err) {
      setMessage({ kind: 'error', text: errorInfo(err).message });
      setPassword('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {USE_MOCK && (
        <div className="auth__demo">
          <Info size={18} />
          <div>
            <strong>Demo accounts</strong> — tap one to fill it in:
            <div className="demo-accounts">
              {DEMO_ACCOUNTS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className="demo-account"
                  onClick={() => {
                    setEmail(a.email);
                    setPassword(a.password);
                    setErrors({});
                    setMessage(null);
                  }}
                >
                  <b>{a.role === 'ADMIN' ? 'Admin' : 'Manager'}</b>
                  <code>{a.email}</code>
                  <code>{a.password}</code>
                </button>
              ))}
            </div>
            <button type="button" className="link-btn" onClick={onGuest}>
              Try as a guest instead
            </button>
          </div>
        </div>
      )}

      {message && (
        <div className={`alert alert--${message.kind}`} role={message.kind === 'error' ? 'alert' : 'status'}>
          {message.kind === 'error' ? <AlertCircle size={18} /> : <Info size={18} />} {message.text}
        </div>
      )}

      <form className="form" onSubmit={submit} noValidate>
        <div className={`field${errors.email ? ' field--error' : ''}`}>
          <label className="field__label" htmlFor="email">
            Work email
          </label>
          <div className="input-icon">
            <Mail size={18} aria-hidden="true" />
            <input
              id="email"
              type="email"
              autoComplete="username"
              placeholder="you@hotel.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={!!errors.email}
              autoFocus={!remembered}
            />
          </div>
          {errors.email && <span className="field__error">{errors.email}</span>}
        </div>

        <div className={`field${errors.password ? ' field--error' : ''}`}>
          <div className="field__row">
            <label className="field__label" htmlFor="password">
              Password
            </label>
            <button type="button" className="link-btn" onClick={() => setMessage({ kind: 'info', text: 'Ask your administrator to reset your password.' })}>
              Forgot password?
            </button>
          </div>
          <div className="input-icon">
            <Lock size={18} aria-hidden="true" />
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyUp={checkCaps}
              onKeyDown={checkCaps}
              aria-invalid={!!errors.password}
              autoFocus={!!remembered}
            />
            <button
              type="button"
              className="input-icon__toggle"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              title={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {errors.password ? (
            <span className="field__error">{errors.password}</span>
          ) : (
            capsLock && <span className="field__hint field__hint--warn">Caps Lock is on</span>
          )}
        </div>

        <label className="checkbox">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          Remember me on this device
        </label>

        <button className="btn btn--primary btn--lg btn--block" type="submit" disabled={busy}>
          {busy ? (
            <>
              <Loader2 size={18} className="spin" /> Signing in…
            </>
          ) : (
            'Sign in'
          )}
        </button>
      </form>
    </>
  );
}

/* ---------------- Guest ---------------- */

function GuestForm({ from }: { from: string }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const demo = useQuery({ queryKey: ['guest', 'demo-credentials'], queryFn: guestPortal.demoCredentials, enabled: USE_MOCK });
  const [reference, setReference] = useState('');
  const [lastName, setLastName] = useState('');
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const r = validate(guestLoginInput, { reference, lastName, remember });
    if (!r.ok) return setErrors(r.errors);
    setErrors({});
    setMessage('');
    setBusy(true);
    try {
      const s = await guestPortal.login(r.data);
      qc.setQueryData(GUEST_SESSION, s);
      navigate(from.startsWith('/guest') ? from : '/guest', { replace: true });
    } catch (err) {
      setMessage(errorInfo(err).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {USE_MOCK && demo.data && (
        <div className="auth__demo">
          <Info size={18} />
          <div>
            <strong>Demo guest</strong> (checked in now)
            <div className="demo-accounts demo-accounts--one">
              <button
                type="button"
                className="demo-account"
                onClick={() => {
                  setReference(demo.data!.reference);
                  setLastName(demo.data!.lastName);
                  setErrors({});
                  setMessage('');
                }}
              >
                <b>Guest</b>
                <code>{demo.data.reference}</code>
                <code>{demo.data.lastName}</code>
              </button>
            </div>
          </div>
        </div>
      )}

      {message && (
        <div className="alert alert--error" role="alert">
          <AlertCircle size={18} /> {message}
        </div>
      )}

      <form className="form" onSubmit={submit} noValidate>
        <div className={`field${errors.reference ? ' field--error' : ''}`}>
          <label className="field__label" htmlFor="ref">
            Booking reference
          </label>
          <div className="input-icon">
            <Hash size={18} aria-hidden="true" />
            <input id="ref" autoCapitalize="characters" autoComplete="off" placeholder="HMS-7KQ2PA" value={reference} onChange={(e) => setReference(e.target.value)} autoFocus />
          </div>
          {errors.reference ? <span className="field__error">{errors.reference}</span> : <span className="field__hint">On your booking confirmation</span>}
        </div>
        <div className={`field${errors.lastName ? ' field--error' : ''}`}>
          <label className="field__label" htmlFor="ln">
            Last name
          </label>
          <div className="input-icon">
            <User size={18} aria-hidden="true" />
            <input id="ln" autoComplete="family-name" placeholder="As on the booking" value={lastName} onChange={(e) => setLastName(e.target.value)} />
          </div>
          {errors.lastName && <span className="field__error">{errors.lastName}</span>}
        </div>
        <label className="checkbox">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Keep me signed in on this phone
        </label>
        <button className="btn btn--primary btn--lg btn--block" disabled={busy}>
          {busy ? (
            <>
              <Loader2 size={18} className="spin" /> Opening your stay…
            </>
          ) : (
            'Sign in'
          )}
        </button>
      </form>
    </>
  );
}
