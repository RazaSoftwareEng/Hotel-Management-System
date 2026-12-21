import type { FastifyInstance } from 'fastify';
import {
  availabilityQuery,
  nightsBetween,
  publicBookingInput,
  type PublicBookingResult,
  type RoomType,
  type RoomTypeAvailability,
} from '@hotel/shared';
import { prisma } from '../db';
import { availableRoomsWhere, newReference, serializable, stayTotal } from '../lib/bookings';
import { hotelToday, toDbDate } from '../lib/dates';
import { badRequest, conflict, notFound, parse } from '../lib/errors';
import { roomTypeInclude, toRoomType } from '../lib/mappers';

export async function publicRoutes(app: FastifyInstance) {
  app.get('/room-types', async (): Promise<RoomType[]> => {
    const types = await prisma.roomType.findMany({ include: roomTypeInclude, orderBy: { priceCents: 'asc' } });
    return types.filter((t) => t._count.rooms > 0).map(toRoomType);
  });

  app.get('/availability', async (req): Promise<RoomTypeAvailability[]> => {
    const q = parse(availabilityQuery, req.query);
    if (q.checkIn < hotelToday()) throw badRequest('Check-in date is in the past');

    const [types, freeRooms] = await Promise.all([
      prisma.roomType.findMany({ where: { capacity: { gte: q.guests } }, orderBy: { priceCents: 'asc' } }),
      prisma.room.groupBy({ by: ['roomTypeId'], where: availableRoomsWhere(q.checkIn, q.checkOut), _count: true }),
    ]);
    const freeByType = new Map(freeRooms.map((r) => [r.roomTypeId, r._count]));
    const nights = nightsBetween(q.checkIn, q.checkOut);

    return types.map((t) => ({
      roomTypeId: t.id,
      name: t.name,
      description: t.description,
      capacity: t.capacity,
      amenities: t.amenities,
      priceCents: t.priceCents,
      nights,
      totalCents: stayTotal(t.priceCents, q.checkIn, q.checkOut),
      availableRooms: freeByType.get(t.id) ?? 0,
    }));
  });

  // Booking requests from the website. They arrive as PENDING; staff confirm them.
  app.post(
    '/bookings',
    { config: { rateLimit: { max: 5, timeWindow: '10 minutes' } } },
    async (req, reply) => {
      const input = parse(publicBookingInput, req.body);
      if (input.checkIn < hotelToday()) throw badRequest('Check-in date is in the past');

      const result = await serializable(async (tx): Promise<PublicBookingResult> => {
        const type = await tx.roomType.findUnique({ where: { id: input.roomTypeId } });
        if (!type) throw notFound('Room type');
        if (input.adults + input.children > type.capacity) {
          throw badRequest(`${type.name} sleeps up to ${type.capacity} guests`);
        }

        const room = await tx.room.findFirst({
          where: { roomTypeId: type.id, ...availableRoomsWhere(input.checkIn, input.checkOut) },
          orderBy: { number: 'asc' },
        });
        if (!room) throw conflict(`No ${type.name} rooms are free for those dates`);

        // Existing guests are matched by email but not modified: an anonymous
        // visitor must not be able to rewrite someone else's guest record.
        const guest = await tx.guest.upsert({
          where: { email: input.guest.email },
          update: {},
          create: { ...input.guest, phone: input.guest.phone ?? '' },
        });
        const nameNote =
          guest.firstName !== input.guest.firstName || guest.lastName !== input.guest.lastName
            ? `Name on request: ${input.guest.firstName} ${input.guest.lastName}. `
            : '';

        const booking = await tx.booking.create({
          data: {
            reference: newReference(),
            status: 'PENDING',
            source: 'WEBSITE',
            checkIn: toDbDate(input.checkIn),
            checkOut: toDbDate(input.checkOut),
            adults: input.adults,
            children: input.children,
            totalCents: stayTotal(type.priceCents, input.checkIn, input.checkOut),
            notes: (nameNote + input.notes).trim(),
            guestId: guest.id,
            roomId: room.id,
          },
        });

        return {
          reference: booking.reference,
          status: booking.status,
          checkIn: input.checkIn,
          checkOut: input.checkOut,
          roomTypeName: type.name,
          totalCents: booking.totalCents,
        };
      });

      return reply.status(201).send(result);
    },
  );
}
