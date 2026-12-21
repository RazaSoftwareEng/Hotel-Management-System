import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Navigate, useLocation } from 'react-router';
import { can, type LoginInput, type Permission, type SessionInfo, type StaffUser } from '@hotel/shared';
import { setUnauthorizedHandler } from '../lib/api';
import { authService } from '../lib/services';
import { Spinner } from '../components/ui';

interface AuthState {
  user: StaffUser | null;
  loading: boolean;
  login: (input: LoginInput) => Promise<void>;
  logout: () => Promise<void>;
  can: (permission: Permission) => boolean;
}

const AuthContext = createContext<AuthState | null>(null);
const SESSION_KEY = ['auth', 'session'];

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const session = useQuery({ queryKey: SESSION_KEY, queryFn: authService.getSession, staleTime: Infinity });
  const user = session.data?.user ?? null;

  useEffect(() => {
    // Any admin request that comes back 401 (expired/revoked session) signs us out locally.
    setUnauthorizedHandler(() => {
      qc.setQueryData<SessionInfo | null>(SESSION_KEY, null);
      qc.removeQueries({ queryKey: ['admin'] });
    });
    return () => setUnauthorizedHandler(null);
  }, [qc]);

  const value: AuthState = {
    user,
    loading: session.isLoading,
    async login(input) {
      const s = await authService.login(input);
      qc.removeQueries({ queryKey: ['admin'] });
      qc.setQueryData(SESSION_KEY, s);
    },
    async logout() {
      await authService.logout().catch(() => undefined);
      qc.setQueryData<SessionInfo | null>(SESSION_KEY, null);
      qc.removeQueries({ queryKey: ['admin'] });
    },
    can: (p) => !!user && can(user.role, p),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}

export function RequirePermission({ permission, children }: { permission: Permission; children: ReactNode }) {
  const auth = useAuth();
  if (!auth.can(permission)) {
    return <p className="muted">You don't have access to this page.</p>;
  }
  return <>{children}</>;
}
