import type { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { config } from '../config';
import { forbidden } from '../lib/errors';

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function isAllowedOrigin(origin: string | undefined): boolean {
  return !!origin && config.CLIENT_ORIGIN.includes(origin.replace(/\/$/, ''));
}

export async function registerSecurity(app: FastifyInstance) {
  // JSON-only API: lock everything down; there are no pages to render.
  await app.register(helmet, {
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    crossOriginResourcePolicy: { policy: 'same-site' },
  });

  // Browsers may call the API only from our own frontend origin(s).
  await app.register(cors, {
    origin: (origin, cb) => cb(null, origin === undefined ? false : isAllowedOrigin(origin)),
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
    maxAge: 600,
  });

  await app.register(rateLimit, { global: true, max: 300, timeWindow: '1 minute' });

  // CORS only hides responses; it does not stop a cross-site form or fetch
  // from reaching us. Reject state-changing requests from any other origin.
  app.addHook('onRequest', async (req) => {
    if (!UNSAFE_METHODS.has(req.method)) return;
    const origin = req.headers.origin;
    if (origin !== undefined) {
      if (!isAllowedOrigin(origin)) throw forbidden('Request origin not allowed');
      return;
    }
    // No Origin header: browsers always send one on cross-site POSTs, so this
    // is a same-origin browser request or a non-browser client. Still refuse
    // anything the browser itself labels as cross-site.
    if (req.headers['sec-fetch-site'] === 'cross-site') throw forbidden('Request origin not allowed');
  });

  app.addHook('onSend', async (req, reply) => {
    reply.header('X-Robots-Tag', 'noindex, nofollow');
    if (req.url.startsWith('/api/admin') || req.url.startsWith('/api/auth')) {
      reply.header('Cache-Control', 'no-store');
    }
  });
}
