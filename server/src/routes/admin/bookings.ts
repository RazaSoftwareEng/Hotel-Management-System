import type { FastifyInstance } from 'fastify';
import type { Prisma } from '@prisma/client';
import {
  BOOKING_TRANSITIONS,
  bookingListQuery,
  bookingStatusInput,
  bookingUpdate,
  idParam,
  staffBookingInput,
  type Booking,
  type Paginated,
} from '@hotel/shared';
import { prisma } from '../../db';
import { newReference, roomIsFree, serializable, stayTotal, UNSELLABLE_ROOM_STATUSES } from '../../lib/bookings';
import { fromDbDate, hotelToday, toDbDate } from '../../lib/dates';
import { badRequest, conflict, notFound, parse } from '../../lib/errors';
import { bookingInclude, toBooking } from '../../lib/mappers';
import { requirePermission } from '../../plugins/auth';

type Tx = Prisma.TransactionClient;

async function loadSellableRoom(tx: Tx, roomId: string, guests: number) {
  const room = await tx.room.findUnique({ where: { id: roomId }, include: { roomType: true } });
  if (!room) throw notFound('Room');
  if (UNSELLABLE_ROOM_STATUSES.includes(room.status)) throw conflict(`Room ${room.number} is not available for sale`);
  if (guests > room.roomType.capacity) {
    throw badRequest(`Room ${room.number} sleeps up to ${room.roomType.capacity} guests`);
  }
  return room;
}

export async function bookingRoutes(app: FastifyInstance) {
  app.addHook('preHandler', requirePermission('reservations.view'));

  app.get('/', async (req): Promise<Paginated<Booking>> => {
    const q = parse(bookingListQuery, req.query);
    const where: Prisma.BookingWhereInput = {
      status: q.status,
      ...(q.to ? { checkIn: { lt: toDbDate(q.to) } } : {}),
      ...(q.from ? { checkOut: { gt: toDbDate(q.from) } } : {}),
      ...(q.q
        ? {
            OR: [
              { reference: { contains: q.q, mode: 'insensitive' } },
              { guest: { firstName: { contains: q.q, mode: 'insensitive' } } },
              { guest: { lastName: { contains: q.q, mode: 'insensitive' } } },
              { guest: { email: { contains: q.q, mode: 'insensitive' } } },
              { room: { number: { equals: q.q } } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      prisma.booking.findMany({
        where,
        include: bookingInclude,
        orderBy: [{ checkIn: 'desc' }, { createdAt: 'desc' }],
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      prisma.booking.count({ where }),
    ]);
    return { items: items.map(toBooking), total, page: q.page, pageSize: q.pageSize };
  });

  app.get('/:id', async (req): Promise<Booking> => {
    const { id } = parse(idParam, req.params);
    const booking = await prisma.booking.findUnique({ where: { id }, include: bookingInclude });
    if (!booking) throw notFound('Booking');
    return toBooking(booking);
  });

  app.post('/', { preHandler: requirePermission('reservations.create') }, async (req, reply) => {
    const input = parse(staffBookingInput, req.body);

    const booking = await serializable(async (tx) => {
      const room = await loadSellableRoom(tx, input.roomId, input.adults + input.children);
      if (!(await roomIsFree(tx, room.id, input.checkIn, input.checkOut))) {
        throw conflict(`Room ${room.number} is already booked for some of those dates`);
      }

      let guestId = input.guestId;
      if (input.guest) {
        const existing = await tx.guest.findUnique({ where: { email: input.guest.email } });
        if (existing) throw conflict('A guest with that email already exists. Choose them from the guest list.');
        guestId = (await tx.guest.create({ data: input.guest })).id;
      } else if (!(await tx.guest.findUnique({ where: { id: guestId! } }))) {
        throw notFound('Guest');
      }

      return tx.booking.create({
        data: {
          reference: newReference(),
          status: input.status,
          source: input.source,
          checkIn: toDbDate(input.checkIn),
          checkOut: toDbDate(input.checkOut),
          adults: input.adults,
          children: input.children,
          totalCents: stayTotal(room.roomType.priceCents, input.checkIn, input.checkOut),
          notes: input.notes,
          guestId: guestId!,
          roomId: room.id,
        },
        include: bookingInclude,
      });
    });

    return reply.status(201).send(toBooking(booking));
  });

  app.patch('/:id', { preHandler: requirePermission('reservations.update') }, async (req): Promise<Booking> => {
    const { id } = parse(idParam, req.params);
    const input = parse(bookingUpdate, req.body);

    const updated = await serializable(async (tx) => {
      const current = await tx.booking.findUnique({ where: { id } });
      if (!current) throw notFound('Booking');
      if (current.status === 'CHECKED_OUT' || current.status === 'CANCELLED') {
        throw conflict('Closed bookings can no longer be changed');
      }

      const checkIn = input.checkIn ?? fromDbDate(current.checkIn);
      const checkOut = input.checkOut ?? fromDbDate(current.checkOut);
      const roomId = input.roomId ?? current.roomId;
      const adults = input.adults ?? current.adults;
      const children = input.children ?? current.children;
      const stayChanged = roomId !== current.roomId || input.checkIn !== undefined;

      if (current.status === 'CHECKED_IN' && (roomId !== current.roomId || checkIn !== fromDbDate(current.checkIn))) {
        throw conflict('For a checked-in guest only the check-out date can change');
      }

      const room = await loadSellableRoom(tx, roomId, adults + children);
      if (stayChanged && !(await roomIsFree(tx, roomId, checkIn, checkOut, id))) {
        throw conflict(`Room ${room.number} is already booked for some of those dates`);
      }

      return tx.booking.update({
        where: { id },
        data: {
          roomId,
          adults,
          children,
          notes: input.notes,
          checkIn: toDbDate(checkIn),
          checkOut: toDbDate(checkOut),
          ...(stayChanged ? { totalCents: stayTotal(room.roomType.priceCents, checkIn, checkOut) } : {}),
        },
        include: bookingInclude,
      });
    });

    return toBooking(updated);
  });

  /** Confirm, check in, check out or cancel. Keeps room status in step. */
  app.post('/:id/status', { preHandler: requirePermission('reservations.frontdesk') }, async (req): Promise<Booking> => {
    const { id } = parse(idParam, req.params);
    const { status } = parse(bookingStatusInput, req.body);
    // Cancelling is an admin-only change; confirm / check-in / check-out are front-desk work.
    if (status === 'CANCELLED') await requirePermission('reservations.cancel')(req);

    const updated = await serializable(async (tx) => {
      const booking = await tx.booking.findUnique({ where: { id }, include: { room: true } });
      if (!booking) throw notFound('Booking');
      if (!BOOKING_TRANSITIONS[booking.status].includes(status)) {
        throw conflict(`A ${booking.status.toLowerCase().replace('_', ' ')} booking can't be set to ${status.toLowerCase().replace('_', ' ')}`);
      }

      if (status === 'CHECKED_IN') {
        const today = hotelToday();
        if (fromDbDate(booking.checkIn) > today) throw conflict('This booking starts on a later date');
        if (fromDbDate(booking.checkOut) <= today) throw conflict('This booking has already ended');
        if (booking.room.status !== 'AVAILABLE') {
          throw conflict(`Room ${booking.room.number} is ${booking.room.status.toLowerCase().replace(/_/g, ' ')}. Make it available first.`);
        }
        await tx.room.update({ where: { id: booking.roomId }, data: { status: 'OCCUPIED' } });
      }
      if (status === 'CHECKED_OUT') {
        await tx.room.update({ where: { id: booking.roomId }, data: { status: 'CLEANING' } });
      }

      return tx.booking.update({ where: { id }, data: { status }, include: bookingInclude });
    });

    return toBooking(updated);
  });
}
