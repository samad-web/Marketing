import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { verifyToken } from '../lib/auth.js';
import { AppError, unauthorized, forbidden, serviceUnavailable } from '../lib/errors.js';
import { userRepo } from '../repositories/index.js';
import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';
import { RedisRateStore } from '../lib/rate-limit-store.js';
import { idempotencyMiddleware, cleanupExpiredIdempotencyKeys } from './idempotency.js';
import type { AuthUser } from '@poster/shared';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/** JWT auth guard. Attaches req.user. Accepts a bearer header, or a `token`
 *  query param for endpoints reached via EventSource (which cannot set headers,
 *  e.g. the SSE progress stream). */
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  let token: string | undefined;
  if (header?.startsWith('Bearer ')) token = header.slice(7);
  else if (typeof req.query.token === 'string') token = req.query.token;
  if (!token) return next(unauthorized('Missing bearer token'));
  try {
    req.user = verifyToken(token);
    next();
  } catch {
    next(unauthorized('Invalid or expired token'));
  }
}

export function requireRole(...roles: AuthUser['role'][]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) return next(forbidden('Insufficient role'));
    next();
  };
}

/** Verify the authed user may access the client in :id. */
export async function requireClientAccess(req: Request, _res: Response, next: NextFunction) {
  const clientId = req.params.id;
  if (!req.user) return next(unauthorized());
  const user = await userRepo.byId(req.user.id);
  if (!user) return next(unauthorized());
  // Admins have global access. Everyone else must have the client explicitly in
  // their grant list — an empty list means NO access (not "all"), so a freshly
  // created restricted user can't reach every tenant by default.
  if (user.role === 'Admin' || user.clientIds.includes(clientId)) {
    return next();
  }
  next(forbidden('No access to this client'));
}

/** Shared-secret guard for inbound webhooks. Accepts the secret as an
 *  `Authorization: Bearer <secret>` header or an `X-Webhook-Secret` header,
 *  compared in constant time. */
export function requireWebhookSecret(req: Request, _res: Response, next: NextFunction) {
  const secret = env.webhookSecret;
  if (!secret) return next(serviceUnavailable('Webhook secret not configured (set WEBHOOK_SECRET)', 'WEBHOOK_NOT_CONFIGURED'));
  const header = req.headers.authorization;
  const provided = header?.startsWith('Bearer ')
    ? header.slice(7)
    : (req.headers['x-webhook-secret'] as string | undefined);
  if (!provided || !timingSafeEqual(provided, secret)) return next(unauthorized('Invalid webhook secret'));
  next();
}

/** Constant-time string compare that won't throw on a length mismatch. */
function timingSafeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

/** async route wrapper so thrown errors hit the error middleware. */
export function wrap<T extends Request>(
  fn: (req: T, res: Response, next: NextFunction) => Promise<unknown>,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req as T, res, next).catch(next);
  };
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: err.message, code: err.code });
  }

  // Express and body-parser throw http-errors carrying their own status — a
  // malformed JSON body is a 400 ("entity.parse.failed"), not a server fault.
  // Report those honestly; anything 5xx stays opaque so internals don't leak.
  const status = (err as any)?.status ?? (err as any)?.statusCode;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    logger.warn('Client request error', {
      method: req.method,
      path: req.path,
      status,
      type: (err as any)?.type,
      err: err instanceof Error ? err.message : String(err),
    });
    return res.status(status).json({
      error: err instanceof Error ? err.message : 'Bad request',
      code: (err as any)?.type ?? (err as any)?.code,
    });
  }

  logger.error('Unhandled request error', {
    method: req.method,
    path: req.path,
    err: err instanceof Error ? err.stack ?? err.message : String(err),
  });
  res.status(500).json({ error: 'Internal server error' });
}

/** express-rate-limit answers with plain text by default; every other error this
 *  API emits is JSON, so keep 429s in the same shape for clients. */
function rateLimited(windowMs: number) {
  return (_req: Request, res: Response) => {
    const retryAfterSec = Math.ceil(windowMs / 1000);
    res.status(429).json({
      error: 'Too Many Requests',
      message: `Rate limit exceeded. Please try again in ${retryAfterSec} seconds.`,
    });
  };
}

// Redis-backed so limits hold across multiple API instances. Each limiter gets
// its own key prefix so their independent windows don't collide.
export const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false, store: new RedisRateStore('rl:auth:'), handler: rateLimited(15 * 60 * 1000) });
export const generateLimiter = rateLimit({ windowMs: 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false, store: new RedisRateStore('rl:generate:'), handler: rateLimited(60 * 1000) });
export const syncLimiter = rateLimit({ windowMs: 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false, store: new RedisRateStore('rl:sync:'), handler: rateLimited(60 * 1000) });
export const webhookLimiter = rateLimit({ windowMs: 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, store: new RedisRateStore('rl:webhook:'), handler: rateLimited(60 * 1000) });
// OAuth callback rate limiter: 10 requests per 15 minutes to prevent DoS attacks
// OAuth callbacks are triggered by external Google redirect, so we rate limit by IP
export const oauthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 requests per window
  standardHeaders: true,
  legacyHeaders: false,
  store: new RedisRateStore('rl:oauth:'),
  handler: rateLimited(15 * 60 * 1000),
  skip: (req: Request) => {
    // Skip rate limiting for health checks or specific circumstances if needed
    return false;
  },
});

// Idempotency middleware
export { idempotencyMiddleware, cleanupExpiredIdempotencyKeys };

// CORS middleware (exported for explicit use; imported and used in app.ts)
export { corsMiddleware, validateCorsConfig } from './cors.middleware.js';
