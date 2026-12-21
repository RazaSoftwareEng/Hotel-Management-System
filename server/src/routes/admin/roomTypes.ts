import type { FastifyInstance } from 'fastify';
import { idParam, roomTypeInput, roomTypeUpdate, type RoomType } from '@hotel/shared';
import { prisma } from '../../db';
import { conflict, parse } from '../../lib/errors';
import { roomTypeInclude, toRoomType } from '../../lib/mappers';
import { requirePermission } from '../../plugins/auth';

export async function roomTypeRoutes(app: FastifyInstance) {
  const view = { preHandler: requirePermission('rooms.view') };
  const manage = { preHandler: requirePermission('rooms.manage') };

  app.get('/', view, async (): Promise<RoomType[]> => {
    const types = await prisma.roomType.findMany({ include: roomTypeInclude, orderBy: { priceCents: 'asc' } });
    return types.map(toRoomType);
  });

  app.post('/', manage, async (req, reply) => {
    const data = parse(roomTypeInput, req.body);
    const created = await prisma.roomType.create({ data, include: roomTypeInclude });
    return reply.status(201).send(toRoomType(created));
  });

  app.patch('/:id', manage, async (req): Promise<RoomType> => {
    const { id } = parse(idParam, req.params);
    const data = parse(roomTypeUpdate, req.body);
    return toRoomType(await prisma.roomType.update({ where: { id }, data, include: roomTypeInclude }));
  });

  app.delete('/:id', manage, async (req, reply) => {
    const { id } = parse(idParam, req.params);
    const rooms = await prisma.room.count({ where: { roomTypeId: id } });
    if (rooms > 0) throw conflict('Move or delete the rooms of this type first');
    await prisma.roomType.delete({ where: { id } });
    return reply.status(204).send();
  });
}
