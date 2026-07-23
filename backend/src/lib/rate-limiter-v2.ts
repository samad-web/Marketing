import { Request, Response, NextFunction } from 'express';
import { redis } from './redis.js';
import { RateLimitError } from './errors.js';
import { logger } from './logger.js';

export interface RateLimitConfig {
  key: (req: Request) => string;
  limit: number;
  window: number; // milliseconds
  keyPrefix?: string;
  skip?: (req: Request) => boolean;
  handler?: (req: Request, res: Response) => void;
}

interface RateLimitData {
  count: number;
  resetAt: number;
}

export class RateLimiter {
  constructor(private config: RateLimitConfig) {}

  private getRedisKey(req: Request): string {
    const prefix = this.config.keyPrefix ?? 'rate-limit';
    const key = this.config.key(req);
    return `${prefix}:${key}`;
  }

  async isAllowed(req: Request): Promise<boolean> {
    if (this.config.skip?.(req)) {
      return true;
    }

    const redisKey = this.getRedisKey(req);
    const now = Date.now();

    try {
      const data = await redis.get(redisKey);
      const rateData: RateLimitData = data ? JSON.parse(data) : { count: 0, resetAt: now + this.config.window };

      // Reset if window has passed
      if (now > rateData.resetAt) {
        rateData.count = 0;
        rateData.resetAt = now + this.config.window;
      }

      if (rateData.count >= this.config.limit) {
        const retryAfter = Math.ceil((rateData.resetAt - now) / 1000);
        logger.warn('Rate limit exceeded', {
          key: redisKey,
          limit: this.config.limit,
          retryAfter,
        });
        return false;
      }

      rateData.count++;
      await redis.setex(redisKey, Math.ceil(this.config.window / 1000), JSON.stringify(rateData));
      return true;
    } catch (error) {
      logger.error('Rate limiter error', { error, key: redisKey });
      // On error, allow the request (fail open)
      return true;
    }
  }

  middleware() {
    return async (req: Request, res: Response, next: NextFunction) => {
      const allowed = await this.isAllowed(req);

      if (!allowed) {
        const retryAfter = Math.ceil(this.config.window / 1000);
        res.set('Retry-After', String(retryAfter));
        res.set('X-RateLimit-Limit', String(this.config.limit));
        res.set('X-RateLimit-Remaining', '0');
        res.set('X-RateLimit-Reset', String(Math.ceil((Date.now() + this.config.window) / 1000)));

        if (this.config.handler) {
          this.config.handler(req, res);
        } else {
          throw new RateLimitError(`Rate limit of ${this.config.limit} requests per ${this.config.window}ms exceeded`, retryAfter);
        }
      } else {
        res.set('X-RateLimit-Limit', String(this.config.limit));
        res.set('X-RateLimit-Remaining', String(this.config.limit - 1));
        res.set('X-RateLimit-Reset', String(Math.ceil((Date.now() + this.config.window) / 1000)));
        next();
      }
    };
  }
}

// Pre-configured rate limiters

export function createAuthRateLimiter(): RateLimiter {
  return new RateLimiter({
    key: (req) => `auth:${req.ip}`,
    limit: 10,
    window: 15 * 60 * 1000, // 15 minutes
    keyPrefix: 'rate-limit',
  });
}

export function createApiRateLimiter(): RateLimiter {
  return new RateLimiter({
    key: (req) => `api:${req.user?.id || req.ip}`,
    limit: 100,
    window: 60 * 1000, // 1 minute
    keyPrefix: 'rate-limit',
  });
}

export function createGenerationRateLimiter(): RateLimiter {
  return new RateLimiter({
    key: (req) => `generation:${req.params.clientId}`,
    limit: 10,
    window: 60 * 60 * 1000, // 1 hour
    keyPrefix: 'rate-limit',
  });
}

export function createWebhookRateLimiter(): RateLimiter {
  return new RateLimiter({
    key: (req) => `webhook:${req.ip}`,
    limit: 50,
    window: 60 * 1000, // 1 minute
    keyPrefix: 'rate-limit',
  });
}

export function createCustomRateLimiter(
  name: string,
  limit: number,
  windowMs: number,
  keyFn: (req: Request) => string,
): RateLimiter {
  return new RateLimiter({
    key: keyFn,
    limit,
    window: windowMs,
    keyPrefix: name,
  });
}

// Utility for checking remaining quota
export async function getRateLimitStatus(redisKey: string, limit: number, window: number): Promise<{ remaining: number; resetAt: Date }> {
  try {
    const data = await redis.get(redisKey);
    const rateData: RateLimitData = data ? JSON.parse(data) : { count: 0, resetAt: Date.now() + window };
    return {
      remaining: Math.max(0, limit - rateData.count),
      resetAt: new Date(rateData.resetAt),
    };
  } catch (error) {
    logger.error('Failed to get rate limit status', { error, redisKey });
    return {
      remaining: limit,
      resetAt: new Date(Date.now() + window),
    };
  }
}
