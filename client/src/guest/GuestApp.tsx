import { useEffect, type ReactNode } from 'react';
import { Navigate, NavLink, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Home, LogOut, ReceiptText, User, UtensilsCrossed } from 'lucide-react';
import { ToastProvider, ConfirmProvider } from '../admin/kit';
import { Spinner } from '../components/ui';
import { DB_EVENT, DB_KEY } from '../lib/mock/db';
import { guestPortal } from '../lib/services/hms';
import { setCurrency } from '../lib/money';
import { GuestHome } from './GuestHome';
import { GuestMenu } from './GuestMenu';
import { GuestOrders } from './GuestOrders';
import { GuestBookings } from './GuestBookings';
import { GuestProfile } from './GuestProfile';
import '../admin/admin.css';
import '../admin/admin-pages.css';
import '../admin/admin-extra.css';
import './guest.css';

export const GUEST_SESSION = ['guest', 'session'];

export function useGuestSession() {
  return useQuery({ queryKey: GUEST_SESSION, queryFn: guestPortal.getSession, staleTime: Infinity });
}

/** Keep the portal live: when staff update an order (any tab), refresh. */
function useLive() {
  const qc = useQueryClient();
  useEffect(() => {
    const refresh = () => void qc.invalidateQueries({ queryKey: ['guest'], predicate: (q) => q.queryKey[1] !== 'session' });
    const onStorage = (e: StorageEvent) => e.key === DB_KEY && refresh();
    window.addEventListener('storage', onStorage);
    window.addEventListener(DB_EVENT, refresh);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(DB_EVENT, refresh);
    };
  }, [qc]);
}

function RequireGuest({ children }: { children: ReactNode }) {
  const { data, isLoading } = useGuestSession();
  const location = useLocation();
  if (isLoading) return <Spinner />;
  if (!data) return <Navigate to="/login?as=guest" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}

function GuestShell() {
  const { data: session } = useGuestSession();
  const hotel = useQuery({ queryKey: ['guest', 'hotel'], queryFn: guestPortal.hotel });
  const qc = useQueryClient();
  const navigate = useNavigate();
  useLive();
  useEffect(() => {
    if (hotel.data) setCurrency(hotel.data.currency);
  }, [hotel.data]);

  async function signOut() {
    await guestPortal.logout();
    qc.setQueryData(GUEST_SESSION, null);
    qc.removeQueries({ queryKey: ['guest'], predicate: (q) => q.queryKey[1] !== 'session' });
    navigate('/login?as=guest', { replace: true });
  }

  return (
    <div className="gp">
      <header className="gp__top">
        <div>
          <span className="gp__hotel">{hotel.data?.hotelName ?? 'Your hotel'}</span>
          <b>Hi, {session?.firstName}</b>
        </div>
        <button className="icon-btn" onClick={signOut} aria-label="Sign out" title="Sign out">
          <LogOut size={18} />
        </button>
      </header>
      <main className="gp__main">
        <Outlet />
      </main>
      <nav className="gp__tabs" aria-label="Guest menu">
        <NavLink to="/guest" end>
          <Home size={20} />
          <span>Home</span>
        </NavLink>
        <NavLink to="/guest/order">
          <UtensilsCrossed size={20} />
          <span>Order</span>
        </NavLink>
        <NavLink to="/guest/orders">
          <ReceiptText size={20} />
          <span>My orders</span>
        </NavLink>
        <NavLink to="/guest/bookings">
          <CalendarDays size={20} />
          <span>Bookings</span>
        </NavLink>
        <NavLink to="/guest/profile">
          <User size={20} />
          <span>Profile</span>
        </NavLink>
      </nav>
    </div>
  );
}

export default function GuestApp() {
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    const prev = document.title;
    document.title = 'Guest portal · HMS';
    return () => {
      meta.remove();
      document.title = prev;
    };
  }, []);

  return (
    <ToastProvider>
      <ConfirmProvider>
        <Routes>
          <Route path="login" element={<Navigate to="/login?as=guest" replace />} />
          <Route
            element={
              <RequireGuest>
                <GuestShell />
              </RequireGuest>
            }
          >
            <Route index element={<GuestHome />} />
            <Route path="order" element={<GuestMenu />} />
            <Route path="orders" element={<GuestOrders />} />
            <Route path="bookings" element={<GuestBookings />} />
            <Route path="profile" element={<GuestProfile />} />
            <Route path="*" element={<Navigate to="/guest" replace />} />
          </Route>
        </Routes>
      </ConfirmProvider>
    </ToastProvider>
  );
}
