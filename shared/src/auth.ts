import { z } from 'zod';

/** Roles that can sign in to the admin panel. */
export const staffRoles = ['ADMIN', 'MANAGER'] as const;
export const staffRole = z.enum(staffRoles);
export type StaffRole = z.infer<typeof staffRole>;

export const password = z.string().min(10, 'Use at least 10 characters').max(200);

export const loginInput = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1, 'Password is required').max(200),
  /** Keep the session after the browser closes. */
  remember: z.boolean().default(false),
});
export type LoginInput = z.input<typeof loginInput>;

export const changePasswordInput = z
  .object({
    currentPassword: z.string().min(1).max(200),
    newPassword: password,
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    path: ['newPassword'],
    message: 'New password must be different',
  });
export type ChangePasswordInput = z.infer<typeof changePasswordInput>;

export interface StaffUser {
  id: string;
  email: string;
  name: string;
  role: StaffRole;
}

/** Response of /api/auth/session and /api/auth/login. */
export interface SessionInfo {
  user: StaffUser;
  /** Send back in the X-CSRF-Token header on every state-changing request. */
  csrfToken: string;
}

export const CSRF_HEADER = 'x-csrf-token';

const A = ['ADMIN'] as const;
const AM = ['ADMIN', 'MANAGER'] as const;

/**
 * Who may do what. Used by the API and to hide UI.
 * Admin: everything. Manager: view + add + daily front-desk work, never edit or delete.
 * (Guests are not staff; they use the guest portal and only ever see their own data.)
 */
export const PERMISSIONS = {
  'dashboard.view': AM,

  'reservations.view': AM,
  'reservations.create': AM,
  /** Confirm, check in, check out. */
  'reservations.frontdesk': AM,
  'reservations.update': A,
  'reservations.cancel': A,

  'rooms.view': AM,
  /** Add, edit and delete rooms and room types. */
  'rooms.manage': A,
  /** Set a room's status by hand (managers change it through housekeeping tasks). */
  'rooms.status': A,

  'guests.view': AM,
  'guests.create': AM,
  'guests.update': A,

  'housekeeping.view': AM,
  'housekeeping.create': AM,
  /** Assign, start and complete tasks. */
  'housekeeping.work': AM,
  'housekeeping.delete': A,

  'billing.view': AM,
  'billing.payment': AM,

  'orders.view': AM,
  /** Accept, prepare, deliver room orders. */
  'orders.handle': AM,
  'orders.cancel': A,

  'reports.view': AM,
  'staff.manage': A,
  'settings.manage': A,
} as const satisfies Record<string, readonly StaffRole[]>;
export type Permission = keyof typeof PERMISSIONS;

export function can(role: StaffRole, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly StaffRole[]).includes(role);
}
