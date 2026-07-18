import { redis } from './redis.js';
import { logger } from './logger.js';

export interface IdempotencyResult<T> {
  isRetry: boolean;
  cachedResult?: T;
}

/**
 * Check if request is idempotent retry and return cached result if available.
 * If not a retry, generate and store the idempotency key.
 */
export async function checkIdempotency<T>(
  idempotencyKey: string,
  ttlSeconds: number = 3600,
): Promise<IdempotencyResult<T>> {
  if (!idempotencyKey) {
    return { isRetry: false };
  }

  const cacheKey = `idempotency:${idempotencyKey}`;

  try {
    const cached = await redis.get(cacheKey);
    if (cached) {
      logger.info('Idempotent retry detected', { idempotencyKey });
      return {
        isRetry: true,
        cachedResult: JSON.parse(cached),
      };
    }
  } catch (err) {
    logger.warn('Idempotency cache check failed', {
      err: String(err),
      idempotencyKey,
    });
    // Continue without cache on error
  }

  return { isRetry: false };
}

/**
 * Store result for idempotency key.
 */
export async function storeIdempotencyResult<T>(
  idempotencyKey: string,
  result: T,
  ttlSeconds: number = 3600,
): Promise<void> {
  if (!idempotencyKey) return;

  const cacheKey = `idempotency:${idempotencyKey}`;

  try {
    await redis.setex(cacheKey, ttlSeconds, JSON.stringify(result));
  } catch (err) {
    logger.warn('Idempotency cache store failed', {
      err: String(err),
      idempotencyKey,
    });
    // Continue without cache on error
  }
}
