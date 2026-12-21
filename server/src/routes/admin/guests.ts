import type { FastifyInstance } from 'fastify';
import type { Prisma } from '@prisma/client';
import { guestInput, guestListQuery, guestUpdate, idParam, type Booking, type Guest, type Paginated } from '@hotel/shared';
import { prisma } from '../../db';
import { notFound, parse } from '../../lib/errors';
import { bookingInclude, guestInclude, toBooking, toGuest } from '../../lib/mappers';
import { requirePermission } from '../../plugins/auth';

export async function guestRoutes(app: FastifyInstance) {
  app.addHook('preHandler', requirePermission('guests.view'));

  app.get('/', async (req): Promise<Paginated<Guest>> => {
    const q = parse(guestListQuery, req.query);
    const where: Prisma.GuestWhereInput = q.q
      ? {
          OR: [
            { firstName: { contains: q.q, mode: 'insensitive' } },
            { lastName: { contains: q.q, mode: 'insensitive' } },
            { email: { contains: q.q, mode: 'insensitive' } },
            { phone: { contains: q.q } },
          ],
        }
      : {};
    const [items, total] = await Promise.all([
      prisma.guest.findMany({
        where,
        include: guestInclude,
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      prisma.guest.count({ where }),
    ]);
    return { items: items.map(toGuest), total, page: q.page, pageSize: q.pageSize };
  });

  app.get('/:id', async (req): Promise<Guest & { bookings: Booking[] }> => {
    const { id } = parse(idParam, req.params);
    const guest = await prisma.guest.findUnique({ where: { id }, include: guestInclude });
    if (!guest) throw notFound('Guest');
    const bookings = await prisma.booking.findMany({
      where: { guestId: id },
      include: bookingInclude,
      orderBy: { checkIn: 'desc' },
    });
    return { ...toGuest(guest), bookings: bookings.map(toBooking) };
  });

  app.post('/', { preHandler: requirePermission('guests.create') }, async (req, reply) => {
    const data = parse(guestInput, req.body);
    const guest = await prisma.guest.create({ data, include: guestInclude });
    return reply.status(201).send(toGuest(guest));
  });

  app.patch('/:id', { preHandler: requirePermission('guests.update') }, async (req): Promise<Guest> => {
    const { id } = parse(idParam, req.params);
    const data = parse(guestUpdate, req.body);
    return toGuest(await prisma.guest.update({ where: { id }, data, include: guestInclude }));
  });
}
