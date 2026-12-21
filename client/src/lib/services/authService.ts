import type { ChangePasswordInput, LoginInput, SessionInfo } from '@hotel/shared';
import { api, ApiError, setCsrfToken } from '../api';
import { USE_MOCK } from '../config';
import { mockAuth } from '../mock/auth';

const apiAuth = {
  /** Current session, or null when not signed in. */
  async getSession(): Promise<SessionInfo | null> {
    try {
      const session = await api.get<SessionInfo>('/api/auth/session');
      setCsrfToken(session.csrfToken);
      return session;
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 0)) {
        setCsrfToken(null);
        return null;
      }
      throw err;
    }
  },

  async login(input: LoginInput): Promise<SessionInfo> {
    const session = await api.post<SessionInfo>('/api/auth/login', input);
    setCsrfToken(session.csrfToken);
    return session;
  },

  async logout(): Promise<void> {
    try {
      await api.post('/api/auth/logout');
    } finally {
      setCsrfToken(null);
    }
  },
};

export const authService = {
  ...(USE_MOCK ? mockAuth : apiAuth),
  changePassword: (input: ChangePasswordInput) => api.post<void>('/api/auth/change-password', input),
};
