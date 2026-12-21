import { z } from 'zod';
import { paginationQuery, trimmed } from './common';

export const guestInput = z.object({
  firstName: trimmed(1, 80),
  lastName: trimmed(1, 80),
  email: z.string().trim().toLowerCase().email().max(200),
  phone: z.string().trim().max(40).default(''),
  notes: z.string().trim().max(2000).default(''),
});
export type GuestInput = z.input<typeof guestInput>;

export const guestUpdate = z.object({
  firstName: trimmed(1, 80).optional(),
  lastName: trimmed(1, 80).optional(),
  email: z.string().trim().toLowerCase().email().max(200).optional(),
  phone: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(2000).optional(),
});
export type GuestUpdate = z.input<typeof guestUpdate>;

export const guestListQuery = paginationQuery.extend({
  q: z.string().trim().max(100).optional(),
});
export type GuestListQuery = z.input<typeof guestListQuery>;

export interface Guest {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  notes: string;
  createdAt: string;
  bookingCount: number;
}
