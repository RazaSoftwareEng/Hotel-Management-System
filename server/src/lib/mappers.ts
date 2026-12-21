import type { Prisma, Staff } from '@prisma/client';
import { nightsBetween, type Booking, type Guest, type Room, type RoomType, type StaffMember } from '@hotel/shared';
import { fromDbDate } from './dates';

export const bookingInclude = {
  guest: true,
  room: { include: { roomType: { select: { name: true } } } },
} satisfies Prisma.BookingInclude;

type BookingRow = Prisma.BookingGetPayload<{ include: typeof bookingInclude }>;

export function toBooking(b: BookingRow): Booking {
  const checkIn = fromDbDate(b.checkIn);
  const checkOut = fromDbDate(b.checkOut);
  return {
    id: b.id,
    reference: b.reference,
    status: b.status,
    source: b.source,
    checkIn,
    checkOut,
    nights: nightsBetween(checkIn, checkOut),
    adults: b.adults,
    children: b.children,
    totalCents: b.totalCents,
    notes: b.notes,
    createdAt: b.createdAt.toISOString(),
    guest: {
      id: b.guest.id,
      firstName: b.guest.firstName,
      lastName: b.guest.lastName,
      email: b.guest.email,
      phone: b.guest.phone,
    },
    room: { id: b.room.id, number: b.room.number, roomTypeName: b.room.roomType.name },
  };
}

export const roomInclude = { roomType: { select: { id: true, name: true } } } satisfies Prisma.RoomInclude;
type RoomRow = Prisma.RoomGetPayload<{ include: typeof roomInclude }>;

export function toRoom(r: RoomRow): Room {
  return { id: r.id, number: r.number, floor: r.floor, status: r.status, notes: r.notes, roomType: r.roomType };
}

export const roomTypeInclude = { _count: { select: { rooms: true } } } satisfies Prisma.RoomTypeInclude;
type RoomTypeRow = Prisma.RoomTypeGetPayload<{ include: typeof roomTypeInclude }>;

export function toRoomType(t: RoomTypeRow): RoomType {
  return {
    id: t.id,
    name: t.name,
    description: t.description,
    priceCents: t.priceCents,
    capacity: t.capacity,
    amenities: t.amenities,
    roomCount: t._count.rooms,
  };
}

export const guestInclude = { _count: { select: { bookings: true } } } satisfies Prisma.GuestInclude;
type GuestRow = Prisma.GuestGetPayload<{ include: typeof guestInclude }>;

export function toGuest(g: GuestRow): Guest {
  return {
    id: g.id,
    firstName: g.firstName,
    lastName: g.lastName,
    email: g.email,
    phone: g.phone,
    notes: g.notes,
    createdAt: g.createdAt.toISOString(),
    bookingCount: g._count.bookings,
  };
}

export function toStaff(s: Staff): StaffMember {
  return {
    id: s.id,
    email: s.email,
    name: s.name,
    role: s.role,
    active: s.active,
    createdAt: s.createdAt.toISOString(),
    lastLoginAt: s.lastLoginAt?.toISOString() ?? null,
  };
}
