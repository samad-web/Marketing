import { Request, Response, NextFunction } from 'express';
import { logger, sanitizers } from '../lib/logger.js';

/**
 * ⚠️ SECURITY: Sanitize request headers to prevent credential exposure (Issue #22)
 * Removes or redacts:
 * - Authorization headers
 * - API keys
 * - Cookies
 * - Webhook secrets
 */
function sanitizeHeaders(headers: Record<string, any>): Record<string, any> {
  const sensitiveHeaders = [
    'authorization',
    'x-api-key',
    'x-webhook-secret',
    'cookie',
    'x-auth-token',
    'bearer',
    'x-access-token',
    'x-refresh-token',
    'x-csrf-token',
  ];

  const result: Record<string, any> = {};
  for (const [key, value] of Object.entries(headers)) {
    const isRedacted = sensitiveHeaders.some((sensitive) =>
      key.toLowerCase().includes(sensitive.toLowerCase()),
    );
    result[key] = isRedacted ? '[REDACTED]' : value;
  }
  return result;
}

/**
 * Log incoming requests (sans sensitive data) - Issue #22
 */
export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const start = Date.now();

  // Determine if we should log headers (reduced in production)
  const shouldLogHeaders = process.env.NODE_ENV === 'development';

  // Log request (with sanitized URL and optional headers)
  const requestMeta: Record<string, any> = {
    method: req.method,
    url: sanitizers.url(req.url),
    ip: req.ip,
  };

  if (shouldLogHeaders) {
    // Only log headers in development, and sanitize them
    requestMeta.headers = sanitizeHeaders(req.headers as Record<string, any>);
  }

  logger.debug('HTTP request', requestMeta);

  // Log response when finished
  res.on('finish', () => {
    const duration = Date.now() - start;
    const level = res.statusCode >= 400 ? 'warn' : 'debug';

    const responseMeta: Record<string, any> = {
      method: req.method,
      url: sanitizers.url(req.url),
      status: res.statusCode,
      durationMs: duration,
    };

    // Log headers in development only
    if (shouldLogHeaders) {
      responseMeta.headers = sanitizeHeaders(res.getHeaders() as Record<string, any>);
    }

    logger[level]('HTTP response', responseMeta);
  });

  next();
}
