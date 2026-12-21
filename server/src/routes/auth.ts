import type { FastifyInstance } from 'fastify';
import { changePasswordInput, loginInput, type SessionInfo } from '@hotel/shared';
import { prisma } from '../db';
import { parse, unauthorized } from '../lib/errors';
import { getDummyHash, hashPassword, verifyPassword } from '../lib/password';
import { authenticate, createSession, destroySession, requireAuth, verifyCsrf } from '../plugins/auth';

export async function authRoutes(app: FastifyInstance) {
  app.post(
    '/login',
    { config: { rateLimit: { max: 10, timeWindow: '15 minutes' } } },
    async (req, reply): Promise<SessionInfo> => {
      const input = parse(loginInput, req.body);
      const staff = await prisma.staff.findUnique({ where: { email: input.email } });

      // Always run one hash check so response time doesn't reveal which emails exist.
      const valid = await verifyPassword(input.password, staff?.passwordHash ?? (await getDummyHash()));
      if (!staff || !valid || !staff.active) throw unauthorized('Incorrect email or password');

      const user = { id: staff.id, email: staff.email, name: staff.name, role: staff.role };
      const session = await createSession(req, reply, user, input.remember);
      await prisma.staff.update({ where: { id: staff.id }, data: { lastLoginAt: new Date() } });
      return { user, csrfToken: session.csrfToken };
    },
  );

  app.post('/logout', async (req, reply) => {
    await destroySession(req, reply);
    return reply.status(204).send();
  });

  app.get('/session', { preHandler: authenticate }, async (req): Promise<SessionInfo> => {
    const { user, csrfToken } = requireAuth(req);
    return { user, csrfToken };
  });

  app.post(
    '/change-password',
    { preHandler: [authenticate, verifyCsrf], config: { rateLimit: { max: 10, timeWindow: '15 minutes' } } },
    async (req, reply) => {
      const auth = requireAuth(req);
      const input = parse(changePasswordInput, req.body);
      const staff = await prisma.staff.findUniqueOrThrow({ where: { id: auth.user.id } });
      if (!(await verifyPassword(input.currentPassword, staff.passwordHash))) {
        throw unauthorized('Current password is incorrect');
      }
      await prisma.$transaction([
        prisma.staff.update({ where: { id: staff.id }, data: { passwordHash: await hashPassword(input.newPassword) } }),
        // Sign out every other device.
        prisma.session.deleteMany({ where: { staffId: staff.id, id: { not: auth.sessionId } } }),
      ]);
      return reply.status(204).send();
    },
  );
}
