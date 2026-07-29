import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';
import { badRequest } from '../lib/errors.js';

const IDEMPOTENCY_KEY_EXPIRATION_HOURS = 24; // Default: 24 hours

/**
 * Hash the request body to detect accidental mutations.
 * If the same idempotency key is used with a different body, reject it.
 */
function hashRequestBody(body: unknown): string {
  const json = JSON.stringify(body || {});
  return crypto.createHash('sha256').update(json).digest('hex');
}

/**
 * Extend Express Request to track idempotency context.
 */
declare global {
  namespace Express {
    interface Request {
      idempotencyKey?: string;
      idempotencyKeyHashUsed?: boolean;
    }
  }
}

/**
 * Idempotency middleware for POST endpoints.
 *
 * Detects the `Idempotency-Key` header and:
 * 1. If the key exists and hasn't expired, returns the cached response
 * 2. If the key exists with different request body, returns 422 Unprocessable Entity
 * 3. If the key doesn't exist, proceeds normally and caches the response
 *
 * The response is intercepted via response.json() to cache it before sending.
 */
export function idempotencyMiddleware(req: Request, res: Response, next: NextFunction) {
  // Only apply to POST/PUT/PATCH/DELETE methods
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    return next();
  }

  const idempotencyKey = req.headers['idempotency-key'] as string | undefined;
  const clientId = req.params.id;

  // Idempotency key is optional; if not provided, skip middleware
  if (!idempotencyKey) {
    return next();
  }

  if (!clientId) {
    // If no clientId in route params, we can't validate idempotency
    // Log and continue (some endpoints may not need it)
    return next();
  }

  // Validate idempotency key format (UUID, nanoid, or simple string)
  if (typeof idempotencyKey !== 'string' || idempotencyKey.length === 0) {
    return next(badRequest('Invalid Idempotency-Key header format'));
  }

  req.idempotencyKey = idempotencyKey;

  // Hash the request body to detect mutations
  const requestHash = hashRequestBody(req.body);

  // Check for existing idempotency key (async)
  (async () => {
    try {
      const existing = await prisma.idempotencyKey.findUnique({
        where: {
          clientId_idempotencyKey: {
            clientId,
            idempotencyKey,
          },
        },
      });

      if (existing) {
        // If the request hash doesn't match, the client sent a different body with same key
        if (existing.requestHash !== requestHash) {
          logger.warn('Idempotency-Key reused with different request body', {
            idempotencyKey,
            clientId,
            previousHash: existing.requestHash,
            newHash: requestHash,
          });
          return next(badRequest(
            'Idempotency-Key was already used with a different request body',
            'IDEMPOTENCY_KEY_CONFLICT',
          ));
        }

        // Check if the key has expired (after 24 hours, discard and allow replay)
        const now = new Date();
        if (existing.expiresAt < now) {
          logger.info('Idempotency-Key expired, allowing replay', {
            idempotencyKey,
            clientId,
            expiresAt: existing.expiresAt,
          });
          // Continue processing as if key doesn't exist
          attachResponseInterceptor(req, res, clientId, idempotencyKey, requestHash);
          return next();
        }

        // Return cached response
        logger.info('Returning cached response for idempotent request', {
          idempotencyKey,
          clientId,
          status: existing.responseStatus,
        });
        res.status(existing.responseStatus).json(existing.responseBody);
        return;
      }

      // No existing key; proceed and attach interceptor to cache the response
      attachResponseInterceptor(req, res, clientId, idempotencyKey, requestHash);
      next();
    } catch (err) {
      // If DB lookup fails, log and continue (fail open to avoid blocking)
      logger.error('Error checking idempotency key', {
        idempotencyKey,
        clientId,
        error: err instanceof Error ? err.message : String(err),
      });
      attachResponseInterceptor(req, res, clientId, idempotencyKey, requestHash);
      next();
    }
  })();
}

/**
 * Attach an interceptor to res.json() to cache the response before sending.
 */
function attachResponseInterceptor(
  req: Request,
  res: Response,
  clientId: string,
  idempotencyKey: string,
  requestHash: string,
) {
  const originalJson = res.json.bind(res);

  // Intercept res.json() calls
  res.json = function (data: unknown): Response {
    // Only cache successful responses (2xx status codes)
    const status = res.statusCode;
    if (status >= 200 && status < 300) {
      (async () => {
        try {
          const expiresAt = new Date(Date.now() + IDEMPOTENCY_KEY_EXPIRATION_HOURS * 60 * 60 * 1000);

          await prisma.idempotencyKey.upsert({
            where: {
              clientId_idempotencyKey: {
                clientId,
                idempotencyKey,
              },
            },
            update: {
              responseBody: data as any,
              responseStatus: status,
              expiresAt,
            },
            create: {
              clientId,
              idempotencyKey,
              method: req.method,
              endpoint: req.path,
              requestHash,
              responseBody: data as any,
              responseStatus: status,
              expiresAt,
            },
          });

          logger.info('Cached idempotent response', {
            idempotencyKey,
            clientId,
            status,
          });
        } catch (err) {
          // If caching fails, log and continue (fail open)
          logger.warn('Failed to cache idempotent response', {
            idempotencyKey,
            clientId,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      })();
    }

    // Always send the response
    return originalJson(data);
  };

  // Also intercept send() calls for edge cases
  const originalSend = res.send.bind(res);
  res.send = function (data?: unknown): Response {
    const status = res.statusCode;
    if (status >= 200 && status < 300 && data) {
      (async () => {
        try {
          const expiresAt = new Date(Date.now() + IDEMPOTENCY_KEY_EXPIRATION_HOURS * 60 * 60 * 1000);

          // Try to parse as JSON, otherwise store as string
          let body: any = data;
          if (typeof data === 'string') {
            try {
              body = JSON.parse(data);
            } catch {
              body = { content: data };
            }
          }

          await prisma.idempotencyKey.upsert({
            where: {
              clientId_idempotencyKey: {
                clientId,
                idempotencyKey,
              },
            },
            update: {
              responseBody: body,
              responseStatus: status,
              expiresAt,
            },
            create: {
              clientId,
              idempotencyKey,
              method: req.method,
              endpoint: req.path,
              requestHash,
              responseBody: body,
              responseStatus: status,
              expiresAt,
            },
          });
        } catch (err) {
          logger.warn('Failed to cache idempotent response via send()', {
            idempotencyKey,
            clientId,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      })();
    }

    return originalSend(data);
  };
}

/**
 * Cleanup job: Remove expired idempotency keys.
 * Run this periodically (e.g., every hour) to avoid table bloat.
 */
export async function cleanupExpiredIdempotencyKeys(): Promise<number> {
  try {
    const result = await prisma.idempotencyKey.deleteMany({
      where: {
        expiresAt: {
          lt: new Date(),
        },
      },
    });

    logger.info('Cleaned up expired idempotency keys', { count: result.count });
    return result.count;
  } catch (err) {
    logger.error('Failed to cleanup expired idempotency keys', {
      error: err instanceof Error ? err.message : String(err),
    });
    return 0;
  }
}
