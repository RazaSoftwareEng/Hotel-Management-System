import type { Booking } from './bookings';
import type { RoomStatus } from './rooms';

/** Returned by the current Fastify API. */
export interface DashboardSummary {
  date: string;
  totalRooms: number;
  roomsByStatus: Record<RoomStatus, number>;
  /** Share of sellable rooms occupied tonight, 0–1. */
  occupancyRate: number;
  arrivalsToday: Booking[];
  departuresToday: Booking[];
  inHouse: number;
  pendingRequests: number;
  revenueThisMonthCents: number;
}

/**
 * Everything the admin dashboard shows. Filled with dummy data for now;
 * the Supabase backend will return this same shape later.
 */
export interface DashboardOverview {
  date: string;
  hotelName: string;
  kpis: {
    occupancyRate: number;
    occupancyDeltaPts: number;
    revenueTodayCents: number;
    revenueDeltaPct: number;
    adrCents: number;
    adrDeltaPct: number;
    revparCents: number;
    revparDeltaPct: number;
  };
  /** One point per day, oldest first. */
  revenueSeries: { date: string; revenueCents: number; occupancyRate: number }[];
  roomStatus: { status: RoomStatus; count: number }[];
  bookingSources: { source: string; bookings: number }[];
  movements: GuestMovement[];
  recentBookings: RecentBooking[];
  housekeeping: { done: number; inProgress: number; pending: number };
  satisfaction: { score: number; reviews: number; recent: { guest: string; rating: number; text: string }[] };
}

export interface GuestMovement {
  id: string;
  type: 'arrival' | 'departure';
  guest: string;
  room: string;
  roomType: string;
  time: string;
  nights: number;
  status: 'expected' | 'checked_in' | 'checked_out' | 'late';
}

export interface RecentBooking {
  reference: string;
  guest: string;
  roomType: string;
  checkIn: string;
  checkOut: string;
  totalCents: number;
  channel: string;
  status: 'confirmed' | 'pending' | 'cancelled';
}
