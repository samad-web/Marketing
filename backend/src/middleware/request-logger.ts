import { Request, Response, NextFunction } from 'express';
import { logger } from '../lib/logger.js';

/**
 * Mask JWT tokens in URLs to prevent token leakage in logs
 */
function maskTokenInUrl(url: string): string {
  return url.replace(/[?&]token=[^&]*/g, '?token=[REDACTED]');
}

/**
 * Log incoming requests (sans sensitive data)
 */
export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const start = Date.now();

  // Log request (with masked token)
  logger.debug('HTTP request', {
    method: req.method,
    path: maskTokenInUrl(req.url),
    ip: req.ip,
  });

  // Log response when finished
  res.on('finish', () => {
    const duration = Date.now() - start;
    const level = res.statusCode >= 400 ? 'warn' : 'debug';
    logger[level]('HTTP response', {
      method: req.method,
      path: maskTokenInUrl(req.url),
      status: res.statusCode,
      durationMs: duration,
    });
  });

  next();
}
