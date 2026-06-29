import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { verifyToken } from '../lib/auth.js';
import { AppError, unauthorized, forbidden, serviceUnavailable } from '../lib/errors.js';
import { userRepo } from '../repositories/index.js';
import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';
import { RedisRateStore } from '../lib/rate-limit-store.js';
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
  logger.error('Unhandled request error', {
    method: req.method,
    path: req.path,
    err: err instanceof Error ? err.stack ?? err.message : String(err),
  });
  res.status(500).json({ error: 'Internal server error' });
}

// Redis-backed so limits hold across multiple API instances. Each limiter gets
// its own key prefix so their independent windows don't collide.
export const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false, store: new RedisRateStore('rl:auth:') });
export const generateLimiter = rateLimit({ windowMs: 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false, store: new RedisRateStore('rl:generate:') });
export const syncLimiter = rateLimit({ windowMs: 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false, store: new RedisRateStore('rl:sync:') });
export const webhookLimiter = rateLimit({ windowMs: 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, store: new RedisRateStore('rl:webhook:') });
