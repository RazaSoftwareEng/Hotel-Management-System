import Fastify, { type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import { config } from './config';
import { registerErrorHandler } from './lib/errors';
import { authenticate, verifyCsrf } from './plugins/auth';
import { registerSecurity } from './plugins/security';
import { authRoutes } from './routes/auth';
import { publicRoutes } from './routes/public';
import { bookingRoutes } from './routes/admin/bookings';
import { dashboardRoutes } from './routes/admin/dashboard';
import { guestRoutes } from './routes/admin/guests';
import { roomRoutes } from './routes/admin/rooms';
import { roomTypeRoutes } from './routes/admin/roomTypes';
import { staffRoutes } from './routes/admin/staff';

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: config.NODE_ENV === 'test' ? false : { level: config.isProd ? 'info' : 'debug', redact: ['req.headers.cookie', 'req.headers["x-csrf-token"]'] },
    trustProxy: config.TRUST_PROXY,
    bodyLimit: 100 * 1024,
  });

  app.decorateRequest('auth', null);
  registerErrorHandler(app);
  await registerSecurity(app);
  await app.register(cookie);

  app.get('/api/health', async () => ({ ok: true }));
  await app.register(authRoutes, { prefix: '/api/auth' });
  await app.register(publicRoutes, { prefix: '/api/public' });

  // Everything under /api/admin needs a staff session, and every
  // state-changing request also needs the session's CSRF token.
  await app.register(
    async (admin) => {
      admin.addHook('preHandler', authenticate);
      admin.addHook('preHandler', verifyCsrf);
      await admin.register(dashboardRoutes, { prefix: '/dashboard' });
      await admin.register(roomTypeRoutes, { prefix: '/room-types' });
      await admin.register(roomRoutes, { prefix: '/rooms' });
      await admin.register(guestRoutes, { prefix: '/guests' });
      await admin.register(bookingRoutes, { prefix: '/bookings' });
      await admin.register(staffRoutes, { prefix: '/staff' });
    },
    { prefix: '/api/admin' },
  );

  return app;
}
