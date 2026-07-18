import { Request, Response, NextFunction } from 'express';
import { checkRateLimit, RateLimitOptions } from '../lib/rate-limiter.js';

export function createRateLimitMiddleware(options: RateLimitOptions) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const clientIp = (
      (req.headers['x-forwarded-for'] as string) ||
      req.socket.remoteAddress ||
      'unknown'
    ).split(',')[0].trim();

    const result = await checkRateLimit(clientIp, options);

    res.setHeader('RateLimit-Limit', options.max);
    res.setHeader('RateLimit-Remaining', result.remaining);
    res.setHeader('RateLimit-Reset', result.resetAt.toISOString());

    if (!result.allowed) {
      return res.status(429).json({
        error: 'Too Many Requests',
        message: `Please try again in ${Math.ceil((result.resetAt.getTime() - Date.now()) / 1000)}s.`,
      });
    }

    next();
  };
}
