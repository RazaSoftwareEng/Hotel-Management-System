/**
 * One sign-in form for all three roles.
 *  - Admin / Manager: work email + password
 *  - Guest: booking reference + last name
 * The form tells them apart by what is typed in the first box, then sends
 * each person to their own area.
 */
import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, BarChart3, BedDouble, ConciergeBell, Eye, EyeOff, Info, Loader2, Lock, ShieldCheck, User, UserRound } from 'lucide-react';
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

const STAFF_SESSION = ['auth', 'session'];
const GUEST_SESSION = ['guest', 'session'];

/** Only the email / reference is remembered on this device, never a password or token. */
const REMEMBER_KEY = 'hms.remembered-email';
const readRemembered = () => {
  try {
    return localStorage.getItem(REMEMBER_KEY) ?? '';
  } catch {
    return '';
  }
};
const saveRemembered = (value: string | null) => {
  try {
    if (value) localStorage.setItem(REMEMBER_KEY, value);
    else localStorage.removeItem(REMEMBER_KEY);
  } catch {
    /* storage blocked */
  }
};

/** Anything with an @ is a staff email; everything else is treated as a booking reference. */
const isGuestId = (v: string) => v.trim() !== '' && !v.includes('@');

export default function SignInPage() {
  const from = (useLocation().state as { from?: string } | null)?.from ?? '';
  const qc = useQueryClient();
  const navigate = useNavigate();
  const staff = useQuery({ queryKey: STAFF_SESSION, queryFn: authService.getSession, staleTime: Infinity });
  const guest = useQuery({ queryKey: GUEST_SESSION, queryFn: guestPortal.getSession, staleTime: Infinity });
  const demoGuest = useQuery({ queryKey: ['guest', 'demo-credentials'], queryFn: guestPortal.demoCredentials, enabled: USE_MOCK });

  const remembered = readRemembered();
  const [identifier, setIdentifier] = useState(remembered);
  const [secret, setSecret] = useState('');
  const [remember, setRemember] = useState(Boolean(remembered));
  const [showSecret, setShowSecret] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = `Sign in · ${APP_NAME}`;
  }, []);

  // Already signed in: go straight to the right area.
  if (staff.data) return <Navigate to={from.startsWith('/admin') ? from : '/admin'} replace />;
  if (guest.data) return <Navigate to={from.startsWith('/guest') ? from : '/guest'} replace />;

  const asGuest = isGuestId(identifier);
  const checkCaps = (e: KeyboardEvent<HTMLInputElement>) => setCapsLock(e.getModifierState('CapsLock'));

  const demos = [
    ...DEMO_ACCOUNTS.map((a) => ({ key: a.id, role: a.role === 'ADMIN' ? 'Admin' : 'Manager', id: a.email, secret: a.password })),
    ...(demoGuest.data ? [{ key: 'guest', role: 'Guest', id: demoGuest.data.reference, secret: demoGuest.data.lastName }] : []),
  ];

  async function submit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);

    if (asGuest) {
      const r = validate(guestLoginInput, { reference: identifier, lastName: secret, remember });
      if (!r.ok) return setErrors({ identifier: r.errors.reference ?? '', secret: r.errors.lastName ?? '' });
      setErrors({});
      setBusy(true);
      try {
        const s = await guestPortal.login(r.data);
        qc.setQueryData(GUEST_SESSION, s);
        saveRemembered(remember ? r.data.reference : null);
        navigate(from.startsWith('/guest') ? from : '/guest', { replace: true });
      } catch (err) {
        setMessage({ kind: 'error', text: errorInfo(err).message });
      } finally {
        setBusy(false);
      }
      return;
    }

    const r = validate(loginInput, { email: identifier, password: secret, remember });
    if (!r.ok) return setErrors({ identifier: r.errors.email ? 'Enter your work email or booking reference' : '', secret: r.errors.password ?? '' });
    setErrors({});
    setBusy(true);
    try {
      const session = await authService.login(r.data);
      qc.removeQueries({ queryKey: ['admin'] });
      qc.setQueryData(STAFF_SESSION, session);
      saveRemembered(remember ? r.data.email : null);
      navigate(from.startsWith('/admin') ? from : '/admin', { replace: true });
    } catch (err) {
      setMessage({ kind: 'error', text: errorInfo(err).message });
      setSecret('');
    } finally {
      setBusy(false);
    }
  }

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
            <p>Hotel team and guests sign in here.</p>
          </header>

          {USE_MOCK && (
            <div className="auth__demo">
              <Info size={18} />
              <div>
                <strong>Demo accounts</strong> — tap one to fill it in:
                <div className="demo-accounts demo-accounts--3">
                  {demos.map((d) => (
                    <button
                      key={d.key}
                      type="button"
                      className="demo-account"
                      onClick={() => {
                        setIdentifier(d.id);
                        setSecret(d.secret);
                        setErrors({});
                        setMessage(null);
                      }}
                    >
                      <b>{d.role}</b>
                      <code title={d.id}>{d.id}</code>
                      <code title={d.secret}>{d.secret}</code>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {message && (
            <div className={`alert alert--${message.kind}`} role={message.kind === 'error' ? 'alert' : 'status'}>
              {message.kind === 'error' ? <AlertCircle size={18} /> : <Info size={18} />} {message.text}
            </div>
          )}

          <form className="form" onSubmit={submit} noValidate>
            <div className={`field${errors.identifier ? ' field--error' : ''}`}>
              <label className="field__label" htmlFor="identifier">
                Email or booking reference
              </label>
              <div className="input-icon">
                <UserRound size={18} aria-hidden="true" />
                <input
                  id="identifier"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="you@hotel.com or HMS-7KQ2PA"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  aria-invalid={!!errors.identifier}
                  autoFocus={!remembered}
                />
              </div>
              {errors.identifier ? (
                <span className="field__error">{errors.identifier}</span>
              ) : (
                <span className="field__hint">Staff: work email · Guests: reference from your booking confirmation</span>
              )}
            </div>

            <div className={`field${errors.secret ? ' field--error' : ''}`}>
              <div className="field__row">
                <label className="field__label" htmlFor="secret">
                  {asGuest ? 'Last name' : 'Password'}
                </label>
                {!asGuest && (
                  <button type="button" className="link-btn" onClick={() => setMessage({ kind: 'info', text: 'Ask your administrator to reset your password.' })}>
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="input-icon">
                {asGuest ? <User size={18} aria-hidden="true" /> : <Lock size={18} aria-hidden="true" />}
                <input
                  id="secret"
                  type={asGuest || showSecret ? 'text' : 'password'}
                  autoComplete={asGuest ? 'family-name' : 'current-password'}
                  placeholder={asGuest ? 'As on your booking' : 'Enter your password'}
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  onKeyUp={checkCaps}
                  onKeyDown={checkCaps}
                  aria-invalid={!!errors.secret}
                  autoFocus={!!remembered}
                />
                {!asGuest && (
                  <button
                    type="button"
                    className="input-icon__toggle"
                    onClick={() => setShowSecret((s) => !s)}
                    aria-label={showSecret ? 'Hide password' : 'Show password'}
                    aria-pressed={showSecret}
                    title={showSecret ? 'Hide password' : 'Show password'}
                  >
                    {showSecret ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                )}
              </div>
              {errors.secret ? (
                <span className="field__error">{errors.secret}</span>
              ) : (
                !asGuest && capsLock && <span className="field__hint field__hint--warn">Caps Lock is on</span>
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
