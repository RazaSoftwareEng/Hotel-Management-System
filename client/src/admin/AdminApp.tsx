import { useEffect, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import type { Permission } from '@hotel/shared';
import { AuthProvider, RequireAuth, useAuth } from './auth';
import { AdminLayout } from './AdminLayout';
import { ConfirmProvider, EmptyState, ToastProvider } from './kit';
import { DashboardPage } from './pages/DashboardPage';
import { ReservationsPage } from './pages/ReservationsPage';
import { RoomsPage } from './pages/RoomsPage';
import { GuestsPage } from './pages/GuestsPage';
import { HousekeepingPage } from './pages/HousekeepingPage';
import { BillingPage } from './pages/BillingPage';
import { ReportsPage } from './pages/ReportsPage';
import { StaffPage } from './pages/StaffPage';
import { SettingsPage } from './pages/SettingsPage';
import { OrdersPage } from './pages/OrdersPage';
import { APP_SHORT } from '../lib/config';
import './admin.css';
import './admin-pages.css';
import './admin-extra.css';

/** Tell search engines not to index anything under /admin. */
function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    const previousTitle = document.title;
    document.title = `${APP_SHORT} Admin`;
    return () => {
      meta.remove();
      document.title = previousTitle;
    };
  }, []);
}

function Guard({ permission, children }: { permission: Permission; children: ReactNode }) {
  const { can } = useAuth();
  if (!can(permission)) return <EmptyState title="No access" text="Your role doesn't include this section. Ask an administrator if you need it." />;
  return <>{children}</>;
}

export default function AdminApp() {
  useNoIndex();
  return (
    <AuthProvider>
      <ToastProvider>
        <ConfirmProvider>
          <Routes>
            {/* One sign-in page for everyone lives at /login. */}
            <Route path="login" element={<Navigate to="/login" replace />} />
            <Route
              element={
                <RequireAuth>
                  <AdminLayout />
                </RequireAuth>
              }
            >
              <Route index element={<DashboardPage />} />
              <Route path="reservations" element={<Guard permission="reservations.view"><ReservationsPage /></Guard>} />
              <Route path="orders" element={<Guard permission="orders.view"><OrdersPage /></Guard>} />
              <Route path="rooms" element={<Guard permission="rooms.view"><RoomsPage /></Guard>} />
              <Route path="guests" element={<Guard permission="guests.view"><GuestsPage /></Guard>} />
              <Route path="housekeeping" element={<Guard permission="housekeeping.view"><HousekeepingPage /></Guard>} />
              <Route path="billing" element={<Guard permission="billing.view"><BillingPage /></Guard>} />
              <Route path="reports" element={<Guard permission="reports.view"><ReportsPage /></Guard>} />
              <Route path="staff" element={<Guard permission="staff.manage"><StaffPage /></Guard>} />
              <Route path="settings" element={<Guard permission="settings.manage"><SettingsPage /></Guard>} />
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Route>
          </Routes>
        </ConfirmProvider>
      </ToastProvider>
    </AuthProvider>
  );
}
