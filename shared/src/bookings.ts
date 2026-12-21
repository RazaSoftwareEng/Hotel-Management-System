import { z } from 'zod';
import { isoDate, nightsBetween, paginationQuery } from './common';
import { guestInput } from './guests';

export const bookingStatuses = ['PENDING', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED'] as const;
export const bookingStatus = z.enum(bookingStatuses);
export type BookingStatus = z.infer<typeof bookingStatus>;

export const bookingSources = ['WEBSITE', 'PHONE', 'WALK_IN', 'EMAIL'] as const;
export const bookingSource = z.enum(bookingSources);
export type BookingSource = z.infer<typeof bookingSource>;

/** Statuses that hold a room for their date range. */
export const ACTIVE_BOOKING_STATUSES = ['PENDING', 'CONFIRMED', 'CHECKED_IN'] as const satisfies readonly BookingStatus[];

/** Allowed status changes. */
export const BOOKING_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['CHECKED_IN', 'CANCELLED'],
  CHECKED_IN: ['CHECKED_OUT'],
  CHECKED_OUT: [],
  CANCELLED: [],
};

export const MAX_NIGHTS = 60;

function checkStay(v: { checkIn?: string; checkOut?: string }, ctx: z.RefinementCtx) {
  if (!v.checkIn || !v.checkOut) return;
  const nights = nightsBetween(v.checkIn, v.checkOut);
  if (nights < 1) ctx.addIssue({ code: 'custom', path: ['checkOut'], message: 'Check-out must be after check-in' });
  if (nights > MAX_NIGHTS) ctx.addIssue({ code: 'custom', path: ['checkOut'], message: `Stays are limited to ${MAX_NIGHTS} nights` });
}

export const availabilityQuery = z
  .object({
    checkIn: isoDate,
    checkOut: isoDate,
    guests: z.coerce.number<string | number>().int().min(1).max(20).default(1),
  })
  .superRefine(checkStay);
export type AvailabilityQuery = z.input<typeof availabilityQuery>;

export interface RoomTypeAvailability {
  roomTypeId: string;
  name: string;
  description: string;
  capacity: number;
  amenities: string[];
  priceCents: number;
  nights: number;
  totalCents: number;
  availableRooms: number;
}

/** Booking request from the public website. A room is assigned automatically. */
export const publicBookingInput = z
  .object({
    roomTypeId: z.string().uuid(),
    checkIn: isoDate,
    checkOut: isoDate,
    adults: z.number().int().min(1).max(20),
    children: z.number().int().min(0).max(20).default(0),
    guest: guestInput.pick({ firstName: true, lastName: true, email: true, phone: true }),
    notes: z.string().trim().max(1000).default(''),
  })
  .superRefine(checkStay);
export type PublicBookingInput = z.input<typeof publicBookingInput>;

export interface PublicBookingResult {
  reference: string;
  status: BookingStatus;
  checkIn: string;
  checkOut: string;
  roomTypeName: string;
  totalCents: number;
}

/** Booking created by staff: either an existing guest or a new one. */
export const staffBookingInput = z
  .object({
    roomId: z.string().uuid(),
    checkIn: isoDate,
    checkOut: isoDate,
    adults: z.number().int().min(1).max(20),
    children: z.number().int().min(0).max(20).default(0),
    guestId: z.string().uuid().optional(),
    guest: guestInput.optional(),
    source: bookingSource.default('PHONE'),
    status: z.enum(['PENDING', 'CONFIRMED']).default('CONFIRMED'),
    notes: z.string().trim().max(1000).default(''),
  })
  .superRefine(checkStay)
  .refine((v) => Boolean(v.guestId) !== Boolean(v.guest), {
    path: ['guestId'],
    message: 'Choose an existing guest or enter a new one',
  });
export type StaffBookingInput = z.input<typeof staffBookingInput>;

export const bookingUpdate = z
  .object({
    roomId: z.string().uuid().optional(),
    checkIn: isoDate.optional(),
    checkOut: isoDate.optional(),
    adults: z.number().int().min(1).max(20).optional(),
    children: z.number().int().min(0).max(20).optional(),
    notes: z.string().trim().max(1000).optional(),
  })
  .superRefine(checkStay)
  .refine((v) => (v.checkIn === undefined) === (v.checkOut === undefined), {
    path: ['checkOut'],
    message: 'Change check-in and check-out together',
  });
export type BookingUpdate = z.input<typeof bookingUpdate>;

export const bookingStatusInput = z.object({ status: bookingStatus });
export type BookingStatusInput = z.infer<typeof bookingStatusInput>;

export const bookingListQuery = paginationQuery.extend({
  status: bookingStatus.optional(),
  q: z.string().trim().max(100).optional(),
  /** Bookings whose stay overlaps [from, to). */
  from: isoDate.optional(),
  to: isoDate.optional(),
});
export type BookingListQuery = z.input<typeof bookingListQuery>;

export interface Booking {
  id: string;
  reference: string;
  status: BookingStatus;
  source: BookingSource;
  checkIn: string;
  checkOut: string;
  nights: number;
  adults: number;
  children: number;
  totalCents: number;
  notes: string;
  createdAt: string;
  guest: { id: string; firstName: string; lastName: string; email: string; phone: string };
  room: { id: string; number: string; roomTypeName: string };
}
