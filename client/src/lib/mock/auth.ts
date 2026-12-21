import type { LoginInput, SessionInfo, StaffUser } from '@hotel/shared';
import { ApiError } from '../api';
import { delay } from '../config';

/**
 * DEMO ONLY. Fake accounts so the admin panel can be tried without a backend.
 * There is no real security here: the "session" is just a marker in browser
 * storage. Replace with Supabase Auth before going live.
 */
export const DEMO_ACCOUNTS: (StaffUser & { password: string })[] = [
  { id: 'u-admin', email: 'admin@hms.com', password: 'Admin@123', name: 'Ali Raza', role: 'ADMIN' },
  { id: 'u-manager', email: 'manager@hms.com', password: 'Manager@123', name: 'Ayesha Khan', role: 'MANAGER' },
];

const KEY = 'hms.demo-session';

function read(): string | null {
  try {
    return sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function write(userId: string | null, remember = false) {
  try {
    sessionStorage.removeItem(KEY);
    localStorage.removeItem(KEY);
    if (userId) (remember ? localStorage : sessionStorage).setItem(KEY, userId);
  } catch {
    /* storage blocked: the demo session simply won't persist */
  }
}

const toSession = (u: StaffUser): SessionInfo => ({
  user: { id: u.id, email: u.email, name: u.name, role: u.role },
  csrfToken: 'demo',
});

export const mockAuth = {
  async getSession(): Promise<SessionInfo | null> {
    await delay(150);
    const id = read();
    const user = DEMO_ACCOUNTS.find((a) => a.id === id);
    return user ? toSession(user) : null;
  },

  async login(input: LoginInput): Promise<SessionInfo> {
    await delay(600);
    const user = DEMO_ACCOUNTS.find((a) => a.email === input.email.trim().toLowerCase() && a.password === input.password);
    if (!user) throw new ApiError(401, { error: 'UNAUTHORIZED', message: 'Incorrect email or password' });
    write(user.id, input.remember ?? false);
    return toSession(user);
  },

  async logout(): Promise<void> {
    await delay(100);
    write(null);
  },
};
