import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { CSRF_HEADER, can, type Permission, type StaffUser } from '@hotel/shared';
import { config } from '../config';
import { prisma } from '../db';
import { forbidden, unauthorized } from '../lib/errors';

export interface AuthContext {
  sessionId: string;
  csrfToken: string;
  user: StaffUser;
}

declare module 'fastify' {
  interface FastifyRequest {
    auth: AuthContext | null;
  }
}

/**
 * In production the cookie uses the __Host- prefix, which browsers accept only
 * with Secure, Path=/ and no Domain, so it can't be set or overwritten by a
 * sibling subdomain.
 */
export const SESSION_COOKIE = config.isProd ? '__Host-hms_sid' : 'hms_sid';

const cookieOptions = {
  httpOnly: true,
  secure: config.isProd,
  sameSite: 'strict' as const,
  path: '/',
};

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
const randomToken = () => randomBytes(32).toString('base64url');
const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * `remember` = persistent cookie that survives a browser restart (until the
 * session TTL). Otherwise a browser-session cookie, dropped when the browser closes.
 * The server-side expiry and idle timeout apply either way.
 */
export async function createSession(
  req: FastifyRequest,
  reply: FastifyReply,
  user: StaffUser,
  remember = false,
): Promise<AuthContext> {
  // Rotate: never reuse a session id that existed before login.
  await destroySession(req, reply);

  const token = randomToken();
  const csrfToken = randomToken();
  const expiresAt = new Date(Date.now() + config.SESSION_TTL_HOURS * 3_600_000);
  const sessionId = sha256(token);
  await prisma.session.create({
    data: {
      id: sessionId,
      staffId: user.id,
      csrfToken,
      expiresAt,
      userAgent: (req.headers['user-agent'] ?? '').slice(0, 300),
      ip: req.ip,
    },
  });
  reply.setCookie(SESSION_COOKIE, token, remember ? { ...cookieOptions, expires: expiresAt } : cookieOptions);
  return { sessionId, csrfToken, user };
}

export async function destroySession(req: FastifyRequest, reply: FastifyReply) {
  const token = req.cookies[SESSION_COOKIE];
  if (token) await prisma.session.deleteMany({ where: { id: sha256(token) } });
  reply.clearCookie(SESSION_COOKIE, cookieOptions);
}

/** preHandler: requires a valid, unexpired session from an active staff member. */
export async function authenticate(req: FastifyRequest, reply: FastifyReply) {
  const token = req.cookies[SESSION_COOKIE];
  if (!token) throw unauthorized();

  const sessionId = sha256(token);
  const session = await prisma.session.findUnique({ where: { id: sessionId }, include: { staff: true } });
  const now = Date.now();
  const idleLimit = config.SESSION_IDLE_MINUTES * 60_000;

  if (
    !session ||
    session.expiresAt.getTime() <= now ||
    now - session.lastSeenAt.getTime() > idleLimit ||
    !session.staff.active
  ) {
    if (session) await prisma.session.delete({ where: { id: sessionId } }).catch(() => undefined);
    reply.clearCookie(SESSION_COOKIE, cookieOptions);
    throw unauthorized('Your session has expired. Please sign in again.');
  }

  // Sliding idle timeout; write at most once a minute.
  if (now - session.lastSeenAt.getTime() > 60_000) {
    await prisma.session.update({ where: { id: sessionId }, data: { lastSeenAt: new Date(now) } });
  }

  const { staff } = session;
  req.auth = {
    sessionId,
    csrfToken: session.csrfToken,
    user: { id: staff.id, email: staff.email, name: staff.name, role: staff.role },
  };
}

/** preHandler: state-changing requests must echo the session's CSRF token. */
export async function verifyCsrf(req: FastifyRequest) {
  if (!UNSAFE_METHODS.has(req.method)) return;
  const auth = requireAuth(req);
  const sent = req.headers[CSRF_HEADER];
  const a = Buffer.from(typeof sent === 'string' ? sent : '');
  const b = Buffer.from(auth.csrfToken);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw forbidden('Invalid or missing CSRF token');
}

export function requireAuth(req: FastifyRequest): AuthContext {
  if (!req.auth) throw unauthorized();
  return req.auth;
}

/** preHandler factory: the signed-in user's role must grant `permission`. */
export function requirePermission(permission: Permission) {
  return async (req: FastifyRequest) => {
    if (!can(requireAuth(req).user.role, permission)) throw forbidden();
  };
}

export async function purgeExpiredSessions() {
  const idleCutoff = new Date(Date.now() - config.SESSION_IDLE_MINUTES * 60_000);
  await prisma.session.deleteMany({
    where: { OR: [{ expiresAt: { lte: new Date() } }, { lastSeenAt: { lt: idleCutoff } }] },
  });
}
