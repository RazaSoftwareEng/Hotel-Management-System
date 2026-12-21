import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  Bell,
  BedDouble,
  CalendarRange,
  ChevronDown,
  ClipboardList,
  ConciergeBell,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  UserCog,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { Permission, RoomOrder } from '@hotel/shared';
import { Logo } from '../components/Logo';
import { USE_MOCK } from '../lib/config';
import { labelOf } from '../lib/forms';
import { ago, setCurrency } from '../lib/money';
import { dashboard, settings as settingsApi } from '../lib/services/hms';
import { useAuth } from './auth';
import { initials } from './kit';
import { useLiveData, useOrderAlerts } from './live';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  permission: Permission;
  end?: boolean;
  badge?: 'orders';
}

const NAV: { section: string; items: NavItem[] }[] = [
  {
    section: 'Overview',
    items: [{ to: '/admin', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard.view', end: true }],
  },
  {
    section: 'Front office',
    items: [
      { to: '/admin/reservations', label: 'Reservations', icon: CalendarRange, permission: 'reservations.view' },
      { to: '/admin/orders', label: 'Room orders', icon: ConciergeBell, permission: 'orders.view', badge: 'orders' },
      { to: '/admin/rooms', label: 'Rooms', icon: BedDouble, permission: 'rooms.view' },
      { to: '/admin/guests', label: 'Guests', icon: Users, permission: 'guests.view' },
      { to: '/admin/housekeeping', label: 'Housekeeping', icon: ClipboardList, permission: 'housekeeping.view' },
    ],
  },
  {
    section: 'Finance',
    items: [
      { to: '/admin/billing', label: 'Billing', icon: CreditCard, permission: 'billing.view' },
      { to: '/admin/reports', label: 'Reports', icon: BarChart3, permission: 'reports.view' },
    ],
  },
  {
    section: 'Administration',
    items: [
      { to: '/admin/staff', label: 'Staff', icon: UserCog, permission: 'staff.manage' },
      { to: '/admin/settings', label: 'Settings', icon: Settings, permission: 'settings.manage' },
    ],
  },
];

const ALL_ITEMS = NAV.flatMap((s) => s.items);

export function AdminLayout() {
  const { user, logout, can } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [sideOpen, setSideOpen] = useState(false);
  const hotel = useQuery({ queryKey: ['admin', 'settings'], queryFn: settingsApi.get });

  useLiveData();
  const alerts = useOrderAlerts(user?.id, can('orders.view'));
  useEffect(() => setSideOpen(false), [pathname]);
  useEffect(() => {
    if (hotel.data) setCurrency(hotel.data.currency);
  }, [hotel.data]);

  const current = [...ALL_ITEMS].sort((a, b) => b.to.length - a.to.length).find((i) => pathname === i.to || pathname.startsWith(`${i.to}/`));

  async function signOut() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className={`shell${sideOpen ? ' shell--open' : ''}`}>
      <aside className="sidebar" aria-label="Admin navigation">
        <div className="sidebar__head">
          <Logo to="/admin" subtitle={hotel.data?.hotelName ?? 'Admin panel'} />
          <button className="icon-btn sidebar__close" onClick={() => setSideOpen(false)} aria-label="Close menu">
            <X size={18} />
          </button>
        </div>
        <nav className="sidebar__nav">
          {NAV.map((group) => {
            const items = group.items.filter((i) => can(i.permission));
            if (!items.length) return null;
            return (
              <div key={group.section} className="sidebar__group">
                <span className="sidebar__label">{group.section}</span>
                {items.map(({ to, label, icon: Icon, end, badge }) => (
                  <NavLink key={to} to={to} end={end}>
                    <Icon size={18} /> {label}
                    {badge === 'orders' && alerts.newCount > 0 && (
                      <span className="nav-badge" aria-label={`${alerts.newCount} new`}>
                        {alerts.newCount}
                      </span>
                    )}
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>
        <div className="sidebar__foot">
          {USE_MOCK && <p className="sidebar__note">Demo mode · sample data saved in this browser</p>}
          <button className="sidebar__signout" onClick={signOut}>
            <LogOut size={18} /> Sign out
          </button>
        </div>
      </aside>
      <button className="shell__scrim" aria-label="Close menu" tabIndex={-1} onClick={() => setSideOpen(false)} />

      <div className="shell__body">
        <header className="appbar">
          <button className="icon-btn appbar__menu" onClick={() => setSideOpen(true)} aria-label="Open menu">
            <Menu size={20} />
          </button>
          <div className="appbar__title">
            <b>{current?.label ?? 'Dashboard'}</b>
            <span>
              {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
            </span>
          </div>
          <div className="appbar__actions">
            <Notifications newOrders={alerts.unread} onSeen={alerts.markAllSeen} />
            <UserMenu name={user?.name ?? ''} email={user?.email ?? ''} role={user ? labelOf(user.role) : ''} onSignOut={signOut} canSettings={can('settings.manage')} />
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

/** Small popover that closes on outside click or Escape. */
function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return { open, setOpen, ref };
}

/** Notification bell: new room orders first, then today's operational reminders. */
function Notifications({ newOrders, onSeen }: { newOrders: RoomOrder[]; onSeen: () => void }) {
  const { open, setOpen, ref } = usePopover();
  const { data } = useQuery({ queryKey: ['admin', 'overview'], queryFn: dashboard.getOverview });
  const [remindersSeen, setRemindersSeen] = useState(false);
  const reminders = data
    ? [
        ...data.movements.filter((m) => m.type === 'arrival' && m.status === 'expected').slice(0, 3).map((m) => ({ title: `${m.guest} arriving today`, meta: `Room ${m.room} · ${m.roomType}`, to: '/admin/reservations' })),
        ...(data.housekeeping.pending ? [{ title: `${data.housekeeping.pending} housekeeping tasks to do`, meta: 'Housekeeping board', to: '/admin/housekeeping' }] : []),
      ]
    : [];
  const unread = newOrders.length + (remindersSeen ? 0 : reminders.length);
  return (
    <div className="popover" ref={ref}>
      <button
        className={`icon-btn${newOrders.length ? ' icon-btn--ring' : ''}`}
        onClick={() => {
          setOpen((o) => !o);
          setRemindersSeen(true);
        }}
        aria-expanded={open}
        aria-label={`Notifications${unread ? `, ${unread} new` : ''}`}
      >
        <Bell size={20} />
        {unread > 0 && <span className="dot-count">{unread}</span>}
      </button>
      {open && (
        <div className="popover__panel popover__panel--wide" role="dialog" aria-label="Notifications">
          <div className="popover__head">
            <b>Notifications</b>
            {newOrders.length > 0 ? (
              <button className="link-btn" onClick={onSeen}>
                Mark orders read
              </button>
            ) : (
              <span className="muted small">Today</span>
            )}
          </div>
          {newOrders.length === 0 && reminders.length === 0 ? (
            <p className="muted small" style={{ padding: '0.6rem' }}>
              You're all caught up.
            </p>
          ) : (
            <ul className="notif-list">
              {newOrders.map((o) => (
                <li key={o.id} className="is-unread notif--order">
                  <Link
                    to="/admin/orders"
                    onClick={() => {
                      onSeen();
                      setOpen(false);
                    }}
                  >
                    <b>
                      <ConciergeBell size={14} /> New room order · Room {o.room.number}
                    </b>
                    <span>
                      {o.guest.name} · {o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')} · {ago(o.placedAt)}
                    </span>
                  </Link>
                </li>
              ))}
              {reminders.map((n) => (
                <li key={n.title}>
                  <Link to={n.to} onClick={() => setOpen(false)}>
                    <b>{n.title}</b>
                    <span>{n.meta}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function UserMenu({ name, email, role, onSignOut, canSettings }: { name: string; email: string; role: string; onSignOut: () => void; canSettings: boolean }) {
  const { open, setOpen, ref } = usePopover();
  return (
    <div className="popover" ref={ref}>
      <button className="user-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu">
        <span className="avatar avatar--sm">{initials(name)}</span>
        <span className="user-btn__text">
          <b>{name}</b>
          <small>{role}</small>
        </span>
        <ChevronDown size={16} />
      </button>
      {open && (
        <div className="popover__panel" role="menu">
          <div className="popover__head popover__head--stack">
            <b>{name}</b>
            <span className="muted small">{email}</span>
          </div>
          {canSettings && (
            <Link className="menu-item menu-item--plain" role="menuitem" to="/admin/settings" onClick={() => setOpen(false)}>
              <Settings size={16} /> Settings
            </Link>
          )}
          <button className="menu-item" role="menuitem" onClick={onSignOut}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}
