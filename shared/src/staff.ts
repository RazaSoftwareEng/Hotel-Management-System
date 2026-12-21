import { z } from 'zod';
import { password, staffRole, type StaffRole } from './auth';
import { trimmed } from './common';

export const staffCreateInput = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  name: trimmed(1, 120),
  role: staffRole,
  password,
});
export type StaffCreateInput = z.input<typeof staffCreateInput>;

export const staffUpdateInput = z.object({
  name: trimmed(1, 120).optional(),
  role: staffRole.optional(),
  active: z.boolean().optional(),
  /** Admin password reset. Signs the person out everywhere. */
  password: password.optional(),
});
export type StaffUpdateInput = z.input<typeof staffUpdateInput>;

export interface StaffMember {
  id: string;
  email: string;
  name: string;
  role: StaffRole;
  active: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}
