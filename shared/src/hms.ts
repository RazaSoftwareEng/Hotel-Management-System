/**
 * Domain types and form schemas for the admin panel.
 * The demo data layer implements these today; the Supabase backend will later.
 */
import { z } from 'zod';
import { type BookingStatus, MAX_NIGHTS } from './bookings';
import { isoDate, nightsBetween, trimmed } from './common';
import { staffRole, type StaffRole } from './auth';
import { roomStatus, type RoomStatus } from './rooms';

const id = z.string().min(1, 'Please choose one');

/* ---------------- Channels ---------------- */
export const channels = ['Direct website', 'Booking.com', 'Expedia', 'Walk-in', 'Phone'] as const;
export const channel = z.enum(channels);
export type Channel = z.infer<typeof channel>;

/* ---------------- Reservations ---------------- */
export interface Reservation {
  id: string;
  reference: string;
  status: BookingStatus;
  channel: Channel;
  checkIn: string;
  checkOut: string;
  nights: number;
  adults: number;
  children: number;
  rateCents: number;
  totalCents: number;
  paidCents: number;
  notes: string;
  createdAt: string;
  guest: { id: string; name: string; email: string; phone: string; vip: boolean };
  room: { id: string; number: string; roomTypeId: string; roomTypeName: string };
}

function stay(v: { checkIn?: string; checkOut?: string }, ctx: z.RefinementCtx) {
  if (!v.checkIn || !v.checkOut) return;
  const n = nightsBetween(v.checkIn, v.checkOut);
  if (n < 1) ctx.addIssue({ code: 'custom', path: ['checkOut'], message: 'Check-out must be after check-in' });
  if (n > MAX_NIGHTS) ctx.addIssue({ code: 'custom', path: ['checkOut'], message: `Stays are limited to ${MAX_NIGHTS} nights` });
}

export const guestFields = z.object({
  firstName: trimmed(1, 80),
  lastName: trimmed(1, 80),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(200),
  phone: z.string().trim().max(40).default(''),
  nationality: z.string().trim().max(60).default(''),
  vip: z.boolean().default(false),
  notes: z.string().trim().max(2000).default(''),
});
export type GuestFields = z.input<typeof guestFields>;

export const reservationInput = z
  .object({
    roomId: id,
    checkIn: isoDate,
    checkOut: isoDate,
    adults: z.number().int().min(1, 'At least 1 adult').max(20),
    children: z.number().int().min(0).max(20).default(0),
    channel: channel.default('Phone'),
    status: z.enum(['PENDING', 'CONFIRMED']).default('CONFIRMED'),
    notes: z.string().trim().max(1000).default(''),
    guestId: z.string().optional(),
    guest: guestFields.optional(),
  })
  .superRefine(stay)
  .refine((v) => Boolean(v.guestId) !== Boolean(v.guest), {
    path: ['guestId'],
    message: 'Choose an existing guest or add a new one',
  });
export type ReservationInput = z.input<typeof reservationInput>;

export const reservationUpdate = z
  .object({
    roomId: id,
    checkIn: isoDate,
    checkOut: isoDate,
    adults: z.number().int().min(1).max(20),
    children: z.number().int().min(0).max(20),
    channel,
    notes: z.string().trim().max(1000),
  })
  .superRefine(stay);
export type ReservationUpdate = z.input<typeof reservationUpdate>;

/* ---------------- Guests ---------------- */
export interface GuestProfile {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  nationality: string;
  vip: boolean;
  notes: string;
  createdAt: string;
  stays: number;
  totalSpentCents: number;
  lastStay: string | null;
}

/* ---------------- Rooms ---------------- */
export interface RoomView {
  id: string;
  number: string;
  floor: number;
  status: RoomStatus;
  notes: string;
  roomType: { id: string; name: string; priceCents: number; capacity: number };
  /** Current in-house guest, if any. */
  occupant: { reservationId: string; guest: string; checkOut: string } | null;
  /** Next arrival from today on, if any. */
  nextArrival: { guest: string; checkIn: string } | null;
}

export const roomFields = z.object({
  number: trimmed(1, 10),
  floor: z.number().int().min(-5, 'Too low').max(200, 'Too high'),
  roomTypeId: id,
  status: roomStatus.default('AVAILABLE'),
  notes: z.string().trim().max(1000).default(''),
});
export type RoomFields = z.input<typeof roomFields>;

export const roomTypeFields = z.object({
  name: trimmed(1, 80),
  description: z.string().trim().max(2000).default(''),
  priceCents: z.number({ error: 'Enter a price' }).int().min(100, 'Price must be at least 1.00').max(10_000_000),
  capacity: z.number().int().min(1).max(20),
  amenities: z.array(trimmed(1, 60)).max(30).default([]),
});
export type RoomTypeFields = z.input<typeof roomTypeFields>;

/* ---------------- Housekeeping ---------------- */
export const taskTypes = ['Cleaning', 'Turndown', 'Inspection', 'Maintenance'] as const;
export const taskPriorities = ['low', 'normal', 'high'] as const;
export const taskStatuses = ['pending', 'in_progress', 'done'] as const;
export type TaskType = (typeof taskTypes)[number];
export type TaskPriority = (typeof taskPriorities)[number];
export type TaskStatus = (typeof taskStatuses)[number];

export interface HousekeepingTask {
  id: string;
  type: TaskType;
  priority: TaskPriority;
  status: TaskStatus;
  notes: string;
  createdAt: string;
  completedAt: string | null;
  room: { id: string; number: string; floor: number; roomTypeName: string; status: RoomStatus };
  assignee: { id: string; name: string } | null;
}

export const taskInput = z.object({
  roomId: id,
  type: z.enum(taskTypes),
  priority: z.enum(taskPriorities).default('normal'),
  assigneeId: z.string().optional(),
  notes: z.string().trim().max(500).default(''),
});
export type TaskInput = z.input<typeof taskInput>;

/* ---------------- Billing ---------------- */
export const paymentMethods = ['Cash', 'Card', 'Bank transfer', 'Online'] as const;
export type PaymentMethod = (typeof paymentMethods)[number];

export interface Payment {
  id: string;
  reservationId: string;
  amountCents: number;
  method: PaymentMethod;
  note: string;
  paidAt: string;
}

export type InvoiceStatus = 'paid' | 'partial' | 'unpaid';

export interface Invoice {
  reservation: Reservation;
  number: string;
  lines: { description: string; quantity: number; unitCents: number; totalCents: number }[];
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  paidCents: number;
  balanceCents: number;
  status: InvoiceStatus;
  payments: Payment[];
}

export const paymentInput = z.object({
  amountCents: z.number({ error: 'Enter an amount' }).int().min(1, 'Enter an amount above zero'),
  method: z.enum(paymentMethods),
  note: z.string().trim().max(200).default(''),
});
export type PaymentInput = z.input<typeof paymentInput>;

/* ---------------- Staff ---------------- */
export const departments = ['Management', 'Front office', 'Housekeeping', 'Kitchen', 'Maintenance'] as const;
export type Department = (typeof departments)[number];

/**
 * A team member. `role` is their admin-panel access (Admin or Manager);
 * null means they work at the hotel but never sign in (e.g. housekeepers, kitchen).
 */
export interface StaffProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  department: Department;
  role: StaffRole | null;
  active: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  openTasks: number;
}

export const staffFields = z.object({
  name: trimmed(2, 120),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(200),
  phone: z.string().trim().max(40).default(''),
  department: z.enum(departments),
  role: staffRole.nullable().default(null),
  active: z.boolean().default(true),
});
export type StaffFields = z.input<typeof staffFields>;

/* ---------------- Settings ---------------- */
export const currencies = ['USD', 'PKR', 'EUR', 'GBP', 'AED'] as const;

export const hotelSettings = z.object({
  hotelName: trimmed(2, 120),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  phone: trimmed(3, 40),
  address: trimmed(3, 300),
  currency: z.enum(currencies),
  taxRatePct: z.number({ error: 'Enter a number' }).min(0, 'Cannot be negative').max(50, 'Too high'),
  checkInTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM'),
  checkOutTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM'),
  notifyNewBooking: z.boolean(),
  notifyCancellation: z.boolean(),
  notifyDailySummary: z.boolean(),
});
export type HotelSettings = z.infer<typeof hotelSettings>;

/* ---------------- Reports ---------------- */
export interface ReportData {
  days: number;
  from: string;
  to: string;
  revenueCents: number;
  occupancyRate: number;
  adrCents: number;
  revparCents: number;
  roomNightsSold: number;
  reservations: number;
  cancellations: number;
  avgStayNights: number;
  series: { date: string; revenueCents: number; occupancyRate: number }[];
  byRoomType: { name: string; revenueCents: number; nights: number }[];
  byChannel: { channel: Channel; reservations: number; revenueCents: number }[];
}

/* ---------------- Room orders (in-room dining & requests) ---------------- */
export const menuCategories = ['Breakfast', 'Mains', 'Snacks', 'Drinks', 'Desserts', 'Room requests'] as const;
export type MenuCategory = (typeof menuCategories)[number];

export interface MenuItem {
  id: string;
  category: MenuCategory;
  name: string;
  description: string;
  priceCents: number;
  /** Rough minutes to deliver. */
  prepMinutes: number;
  vegetarian?: boolean;
  popular?: boolean;
  available: boolean;
}

export const orderStatuses = ['placed', 'accepted', 'preparing', 'on_the_way', 'delivered', 'cancelled'] as const;
export type OrderStatus = (typeof orderStatuses)[number];

/** The next step staff can move an order to. */
export const ORDER_FLOW: Record<OrderStatus, OrderStatus | null> = {
  placed: 'accepted',
  accepted: 'preparing',
  preparing: 'on_the_way',
  on_the_way: 'delivered',
  delivered: null,
  cancelled: null,
};

export interface RoomOrder {
  id: string;
  number: string;
  reservationId: string;
  guest: { id: string; name: string };
  room: { id: string; number: string };
  items: { menuItemId: string; name: string; quantity: number; unitCents: number }[];
  totalCents: number;
  notes: string;
  /** null = as soon as possible, otherwise HH:MM today. */
  deliverAt: string | null;
  status: OrderStatus;
  placedAt: string;
  updatedAt: string;
  history: { status: OrderStatus; at: string; by: string }[];
}

export const orderInput = z.object({
  items: z
    .array(z.object({ menuItemId: z.string().min(1), quantity: z.number().int().min(1).max(20) }))
    .min(1, 'Add at least one item'),
  notes: z.string().trim().max(300).default(''),
  deliverAt: z
    .string()
    .regex(/^\d{2}:\d{2}$/, 'Use HH:MM')
    .nullable()
    .default(null),
});
export type OrderInput = z.input<typeof orderInput>;

/* ---------------- Guest portal ---------------- */
export const guestLoginInput = z.object({
  reference: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^(HMS-)?[A-Z0-9]{6}$/, 'Enter the reference from your confirmation, e.g. HMS-7KQ2PA')
    .transform((v) => (v.startsWith('HMS-') ? v : `HMS-${v}`)),
  lastName: trimmed(1, 80),
  remember: z.boolean().default(false),
});
export type GuestLoginInput = z.input<typeof guestLoginInput>;

export interface GuestSession {
  guestId: string;
  name: string;
  firstName: string;
}

export interface GuestStay extends Reservation {
  roomServiceCents: number;
  taxCents: number;
  grandTotalCents: number;
  balanceCents: number;
  canOrder: boolean;
}
