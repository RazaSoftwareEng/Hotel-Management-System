import type { FastifyInstance } from 'fastify';
import { idParam, staffCreateInput, staffUpdateInput, type StaffMember } from '@hotel/shared';
import { prisma } from '../../db';
import { badRequest, notFound, parse } from '../../lib/errors';
import { toStaff } from '../../lib/mappers';
import { hashPassword } from '../../lib/password';
import { requireAuth, requirePermission } from '../../plugins/auth';

export async function staffRoutes(app: FastifyInstance) {
  app.addHook('preHandler', requirePermission('staff.manage'));

  app.get('/', async (): Promise<StaffMember[]> => {
    const staff = await prisma.staff.findMany({ orderBy: [{ active: 'desc' }, { name: 'asc' }] });
    return staff.map(toStaff);
  });

  app.post('/', async (req, reply) => {
    const { password, ...data } = parse(staffCreateInput, req.body);
    const staff = await prisma.staff.create({ data: { ...data, passwordHash: await hashPassword(password) } });
    return reply.status(201).send(toStaff(staff));
  });

  app.patch('/:id', async (req): Promise<StaffMember> => {
    const { id } = parse(idParam, req.params);
    const { password, ...data } = parse(staffUpdateInput, req.body);
    const me = requireAuth(req).user;

    if (id === me.id && (data.active === false || (data.role && data.role !== 'ADMIN'))) {
      throw badRequest("You can't deactivate yourself or remove your own admin role");
    }

    const existing = await prisma.staff.findUnique({ where: { id } });
    if (!existing) throw notFound('Staff member');

    const passwordHash = password ? await hashPassword(password) : undefined;
    const roleChanged = data.role !== undefined && data.role !== existing.role;
    const [staff] = await prisma.$transaction([
      prisma.staff.update({ where: { id }, data: { ...data, passwordHash } }),
      // A password reset, role change or deactivation signs the person out everywhere.
      ...(password || roleChanged || data.active === false ? [prisma.session.deleteMany({ where: { staffId: id } })] : []),
    ]);
    return toStaff(staff);
  });
}
