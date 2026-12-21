import type { FastifyInstance } from 'fastify';
import { ACTIVE_BOOKING_STATUSES, idParam, roomInput, roomListQuery, roomStatusInput, roomUpdate, type Room } from '@hotel/shared';
import { prisma } from '../../db';
import { conflict, parse } from '../../lib/errors';
import { roomInclude, toRoom } from '../../lib/mappers';
import { requirePermission } from '../../plugins/auth';

export async function roomRoutes(app: FastifyInstance) {
  const manage = { preHandler: requirePermission('rooms.manage') };

  app.get('/', { preHandler: requirePermission('rooms.view') }, async (req): Promise<Room[]> => {
    const q = parse(roomListQuery, req.query);
    const rooms = await prisma.room.findMany({
      where: { status: q.status, roomTypeId: q.roomTypeId },
      include: roomInclude,
      orderBy: [{ floor: 'asc' }, { number: 'asc' }],
    });
    return rooms.map(toRoom);
  });

  app.post('/', manage, async (req, reply) => {
    const data = parse(roomInput, req.body);
    const room = await prisma.room.create({ data, include: roomInclude });
    return reply.status(201).send(toRoom(room));
  });

  app.patch('/:id', manage, async (req): Promise<Room> => {
    const { id } = parse(idParam, req.params);
    const data = parse(roomUpdate, req.body);
    return toRoom(await prisma.room.update({ where: { id }, data, include: roomInclude }));
  });

  // Housekeeping and front desk can change status without full edit rights.
  app.post('/:id/status', { preHandler: requirePermission('rooms.status') }, async (req): Promise<Room> => {
    const { id } = parse(idParam, req.params);
    const { status } = parse(roomStatusInput, req.body);
    return toRoom(await prisma.room.update({ where: { id }, data: { status }, include: roomInclude }));
  });

  app.delete('/:id', manage, async (req, reply) => {
    const { id } = parse(idParam, req.params);
    const bookings = await prisma.booking.count({ where: { roomId: id } });
    if (bookings > 0) {
      const active = await prisma.booking.count({ where: { roomId: id, status: { in: [...ACTIVE_BOOKING_STATUSES] } } });
      throw conflict(
        active > 0
          ? 'This room has upcoming bookings. Move them to another room first.'
          : 'This room has booking history. Set it to Out of service instead of deleting it.',
      );
    }
    await prisma.room.delete({ where: { id } });
    return reply.status(204).send();
  });
}
