import { Express, Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';
import { logger } from '../lib/logger.js';
import { metricsCollector } from '../lib/metrics.js';
import { createApiRateLimiter, createAuthRateLimiter } from '../lib/rate-limiter-v2.js';
import { auditLogger, AuditAction } from '../lib/audit-logger.js';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      startTime: number;
      clientId?: string;
      tenantId?: string;
    }
  }
}

// Request ID middleware for tracing
export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  req.requestId = req.headers['x-request-id'] as string || randomUUID();
  res.set('X-Request-ID', req.requestId);
  req.startTime = Date.now();
  next();
}

// Request logging middleware
export function requestLoggingMiddleware(req: Request, res: Response, next: NextFunction): void {
  const originalSend = res.send;

  res.send = function (data) {
    const durationMs = Date.now() - req.startTime;

    logger.info('HTTP Request', {
      requestId: req.requestId,
      method: req.method,
      path: req.path,
      query: req.query,
      statusCode: res.statusCode,
      durationMs,
      userId: (req as any).user?.id,
      clientId: (req as any).clientId,
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });

    return originalSend.call(this, data);
  };

  next();
}

// Error handling middleware
export function errorHandlingMiddleware(err: Error, req: Request, res: Response, next: NextFunction): void {
  const durationMs = Date.now() - req.startTime;

  logger.error('Request Error', {
    requestId: req.requestId,
    method: req.method,
    path: req.path,
    statusCode: res.statusCode || 500,
    durationMs,
    errorMessage: err.message,
    errorStack: err.stack,
    userId: (req as any).user?.id,
    clientId: (req as any).clientId,
    ip: req.ip,
  });

  auditLogger.logFailure(AuditAction.API_KEY_CREATE, {
    userId: (req as any).user?.id,
    clientId: (req as any).clientId,
    ipAddress: req.ip,
  }, err);

  if (!res.headersSent) {
    res.status(500).json({
      error: 'Internal Server Error',
      message: err.message,
      requestId: req.requestId,
      status: 500,
    });
  }
}

export function setupInfrastructure(app: Express): void {
  // Request tracking
  app.use(requestIdMiddleware);
  app.use(requestLoggingMiddleware);

  // Metrics collection
  app.use(metricsCollector.middleware());

  // Rate limiting for authentication endpoints
  const authLimiter = createAuthRateLimiter();
  app.post('/api/auth/login', authLimiter.middleware());
  app.post('/api/auth/refresh', authLimiter.middleware());

  // Rate limiting for general API
  const apiLimiter = createApiRateLimiter();
  app.use('/api/', apiLimiter.middleware());

  // Error handling (must be last)
  app.use(errorHandlingMiddleware);

  logger.info('Infrastructure middleware initialized', {
    metricsEnabled: true,
    rateLimitingEnabled: true,
    auditLoggingEnabled: true,
    healthChecksEnabled: true,
  });
}

// Utility to format error response
export function formatErrorResponse(error: unknown, requestId?: string) {
  if (error instanceof Error) {
    return {
      error: error.name,
      message: error.message,
      status: 500,
      requestId,
      timestamp: new Date().toISOString(),
    };
  }

  return {
    error: 'Unknown Error',
    message: String(error),
    status: 500,
    requestId,
    timestamp: new Date().toISOString(),
  };
}
