import { redis } from './redis.js';
import { logger } from './logger.js';

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  keyPrefix: string;
  skipSuccessfulRequests?: boolean;
}

export async function checkRateLimit(
  identifier: string,
  options: RateLimitOptions,
): Promise<{ allowed: boolean; remaining: number; resetAt: Date }> {
  const key = `${options.keyPrefix}:${identifier}`;
  const now = Date.now();

  try {
    const count = await redis.incr(key);

    if (count === 1) {
      await redis.expire(key, Math.ceil(options.windowMs / 1000));
    }

    const remaining = Math.max(0, options.max - count);
    const resetAt = new Date(now + options.windowMs);

    if (count > options.max) {
      logger.warn('Rate limit exceeded', {
        identifier,
        limit: options.max,
        current: count,
        window: `${options.windowMs / 1000}s`,
      });

      return {
        allowed: false,
        remaining: 0,
        resetAt,
      };
    }

    return {
      allowed: true,
      remaining,
      resetAt,
    };
  } catch (err) {
    logger.error('Rate limiter error', { err: String(err), key });
    return {
      allowed: true,
      remaining: options.max,
      resetAt: new Date(now + options.windowMs),
    };
  }
}
