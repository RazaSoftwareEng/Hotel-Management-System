import type { FastifyInstance } from 'fastify';
import { Prisma } from '@prisma/client';
import { ZodError, type ZodTypeAny, type z } from 'zod';
import type { ApiErrorBody } from '@hotel/shared';

export class HttpError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export const badRequest = (message: string) => new HttpError(400, 'BAD_REQUEST', message);
export const unauthorized = (message = 'Please sign in') => new HttpError(401, 'UNAUTHORIZED', message);
export const forbidden = (message = 'You do not have access to this') => new HttpError(403, 'FORBIDDEN', message);
export const notFound = (what = 'Resource') => new HttpError(404, 'NOT_FOUND', `${what} not found`);
export const conflict = (message: string) => new HttpError(409, 'CONFLICT', message);

/** Validate input with a shared Zod schema; a failure becomes a 400 response. */
export function parse<S extends ZodTypeAny>(schema: S, data: unknown): z.output<S> {
  return schema.parse(data ?? {});
}

export function registerErrorHandler(app: FastifyInstance) {
  app.setErrorHandler((err, req, reply) => {
    let status = 500;
    let body: ApiErrorBody = { error: 'INTERNAL', message: 'Something went wrong' };

    if (err instanceof ZodError) {
      status = 400;
      body = {
        error: 'VALIDATION',
        message: 'Some fields are invalid',
        issues: err.issues.map((i) => ({ path: i.path.map(String).join('.'), message: i.message })),
      };
    } else if (err instanceof HttpError) {
      status = err.statusCode;
      body = { error: err.code, message: err.message };
    } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (err.code === 'P2002') {
        status = 409;
        const target = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : 'value';
        body = { error: 'CONFLICT', message: `That ${target} is already in use` };
      } else if (err.code === 'P2025') {
        status = 404;
        body = { error: 'NOT_FOUND', message: 'Record not found' };
      } else if (err.code === 'P2003') {
        status = 409;
        body = { error: 'CONFLICT', message: 'This record is still referenced by other records' };
      } else if (err.code === 'P2034') {
        status = 409;
        body = { error: 'CONFLICT', message: 'Another change happened at the same time. Please try again.' };
      }
    } else if (typeof (err as { statusCode?: number }).statusCode === 'number') {
      // Fastify's own errors (bad JSON, body too large, rate limit, ...).
      const e = err as { statusCode: number; code?: string; message: string };
      status = e.statusCode;
      body = { error: e.code ?? 'ERROR', message: status >= 500 ? 'Something went wrong' : e.message };
    }

    if (status >= 500) req.log.error({ err }, 'request failed');
    reply.status(status).send(body);
  });

  app.setNotFoundHandler((req, reply) => {
    reply.status(404).send({ error: 'NOT_FOUND', message: `No route for ${req.method} ${req.url}` } satisfies ApiErrorBody);
  });
}
