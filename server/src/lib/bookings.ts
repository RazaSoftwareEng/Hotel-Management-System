import { randomInt } from 'node:crypto';
import { Prisma, type RoomStatus } from '@prisma/client';
import { ACTIVE_BOOKING_STATUSES, nightsBetween } from '@hotel/shared';
import { prisma } from '../db';
import { toDbDate } from './dates';

type Tx = Prisma.TransactionClient;

/** Rooms in these states can't be sold. */
export const UNSELLABLE_ROOM_STATUSES: RoomStatus[] = ['MAINTENANCE', 'OUT_OF_SERVICE'];

/** Bookings overlap when one starts before the other ends (check-out day is free). */
export function overlapping(checkIn: string, checkOut: string): Prisma.BookingWhereInput {
  return {
    status: { in: [...ACTIVE_BOOKING_STATUSES] },
    checkIn: { lt: toDbDate(checkOut) },
    checkOut: { gt: toDbDate(checkIn) },
  };
}

export async function roomIsFree(tx: Tx, roomId: string, checkIn: string, checkOut: string, excludeBookingId?: string) {
  const clash = await tx.booking.findFirst({
    where: { roomId, ...overlapping(checkIn, checkOut), ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}) },
    select: { id: true },
  });
  return !clash;
}

/** Sellable rooms with no overlapping active booking. */
export function availableRoomsWhere(checkIn: string, checkOut: string): Prisma.RoomWhereInput {
  return {
    status: { notIn: UNSELLABLE_ROOM_STATUSES },
    bookings: { none: overlapping(checkIn, checkOut) },
  };
}

export const stayTotal = (priceCents: number, checkIn: string, checkOut: string) =>
  priceCents * nightsBetween(checkIn, checkOut);

// No 0/O/1/I to keep references easy to read over the phone.
const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newReference(): string {
  let s = '';
  for (let i = 0; i < 6; i++) s += REF_ALPHABET[randomInt(REF_ALPHABET.length)];
  return `HMS-${s}`;
}

/**
 * Run a booking write in a SERIALIZABLE transaction so two concurrent requests
 * can't both pass the "room is free" check. Postgres aborts one of them; we
 * retry a few times before giving up with a 409.
 */
export async function serializable<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await prisma.$transaction(fn, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (err) {
      const retryable =
        err instanceof Prisma.PrismaClientKnownRequestError &&
        (err.code === 'P2034' || (err.code === 'P2002' && String(err.meta?.target).includes('reference')));
      if (!retryable || attempt >= 4) throw err;
    }
  }
}
