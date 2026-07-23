import { Response } from 'express';

export enum ErrorCode {
  // Authentication
  AUTH_INVALID_CREDENTIALS = 'AUTH_INVALID_CREDENTIALS',
  AUTH_TOKEN_EXPIRED = 'AUTH_TOKEN_EXPIRED',
  AUTH_TOKEN_INVALID = 'AUTH_TOKEN_INVALID',
  AUTH_MISSING_TOKEN = 'AUTH_MISSING_TOKEN',
  AUTH_UNAUTHORIZED = 'AUTH_UNAUTHORIZED',

  // Validation
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  INVALID_INPUT = 'INVALID_INPUT',

  // Resource
  NOT_FOUND = 'NOT_FOUND',
  CONFLICT = 'CONFLICT',
  GONE = 'GONE',

  // Rate limiting & capacity
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  QUOTA_EXCEEDED = 'QUOTA_EXCEEDED',
  CIRCUIT_BREAKER_OPEN = 'CIRCUIT_BREAKER_OPEN',

  // External API errors
  EXTERNAL_SERVICE_ERROR = 'EXTERNAL_SERVICE_ERROR',
  OPENAI_API_ERROR = 'OPENAI_API_ERROR',
  DRIVE_API_ERROR = 'DRIVE_API_ERROR',
  EVOLUTION_API_ERROR = 'EVOLUTION_API_ERROR',

  // Business logic
  GENERATION_FAILED = 'GENERATION_FAILED',
  RENDER_FAILED = 'RENDER_FAILED',
  DISPATCH_FAILED = 'DISPATCH_FAILED',
  SHEET_SYNC_FAILED = 'SHEET_SYNC_FAILED',
  SCHEDULE_UPDATED = 'SCHEDULE_UPDATED',
  GENERATION_CANCEL = 'GENERATION_CANCEL',

  // System
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE',
  DATABASE_ERROR = 'DATABASE_ERROR',
  TIMEOUT = 'TIMEOUT',

  // Security
  FORBIDDEN = 'FORBIDDEN',
  TENANT_ISOLATION_VIOLATION = 'TENANT_ISOLATION_VIOLATION',
}

export class AppError extends Error {
  constructor(
    public code: ErrorCode,
    public status: number,
    message: string,
    public details?: Record<string, any>,
    public userMessage?: string,
    public retryable?: boolean,
    public retryAfter?: number,
  ) {
    super(message);
    this.name = 'AppError';
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: Record<string, any>) {
    super(ErrorCode.VALIDATION_ERROR, 400, message, details);
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string, id?: string) {
    const message = id ? `${resource} with id "${id}" not found` : `${resource} not found`;
    super(ErrorCode.NOT_FOUND, 404, message);
  }
}

export class ConflictError extends AppError {
  constructor(message: string, details?: Record<string, any>) {
    super(ErrorCode.CONFLICT, 409, message, details);
  }
}

export class AuthError extends AppError {
  constructor(message: string, details?: Record<string, any>) {
    super(ErrorCode.AUTH_UNAUTHORIZED, 401, message, details);
  }
}

export class InvalidTokenError extends AppError {
  constructor(message: string = 'Invalid or expired token') {
    super(ErrorCode.AUTH_TOKEN_INVALID, 401, message);
  }
}

export class RateLimitError extends AppError {
  constructor(message: string = 'Rate limit exceeded', retryAfter: number = 60) {
    super(
      ErrorCode.RATE_LIMIT_EXCEEDED,
      429,
      message,
      undefined,
      'Too many requests. Please try again later.',
      true,
      retryAfter,
    );
  }
}

export class CircuitBreakerOpenError extends AppError {
  constructor(service: string) {
    super(
      ErrorCode.CIRCUIT_BREAKER_OPEN,
      503,
      `Circuit breaker open for ${service}`,
      undefined,
      'Service temporarily unavailable. Please try again later.',
      true,
      30,
    );
  }
}

export class ExternalServiceError extends AppError {
  constructor(
    service: string,
    message: string,
    details?: Record<string, any>,
    retryable: boolean = true,
  ) {
    const code =
      service === 'openai' ? ErrorCode.OPENAI_API_ERROR :
      service === 'drive' ? ErrorCode.DRIVE_API_ERROR :
      service === 'evolution' ? ErrorCode.EVOLUTION_API_ERROR :
      ErrorCode.EXTERNAL_SERVICE_ERROR;

    super(
      code,
      503,
      `${service} API error: ${message}`,
      details,
      'External service error. Please try again later.',
      retryable,
      retryable ? 30 : undefined,
    );
  }
}

export class GenerationError extends AppError {
  constructor(message: string, details?: Record<string, any>) {
    super(
      ErrorCode.GENERATION_FAILED,
      500,
      `Generation failed: ${message}`,
      details,
      'Failed to generate posters. Please check your template and data.',
    );
  }
}

export class RenderError extends AppError {
  constructor(message: string, formatId?: string) {
    super(
      ErrorCode.RENDER_FAILED,
      500,
      `Render failed${formatId ? ` for format ${formatId}` : ''}: ${message}`,
      formatId ? { formatId } : undefined,
      'Failed to render poster. Please try again.',
    );
  }
}

export class TenantIsolationError extends AppError {
  constructor(message: string = 'Access denied') {
    super(
      ErrorCode.TENANT_ISOLATION_VIOLATION,
      403,
      message,
      undefined,
      'You do not have access to this resource.',
    );
  }
}

export class InternalError extends AppError {
  constructor(message: string = 'Internal server error', details?: Record<string, any>) {
    super(ErrorCode.INTERNAL_ERROR, 500, message, details);
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message: string = 'Service unavailable') {
    super(
      ErrorCode.SERVICE_UNAVAILABLE,
      503,
      message,
      undefined,
      'Service is temporarily unavailable. Please try again later.',
      true,
      60,
    );
  }
}

export class TimeoutError extends AppError {
  constructor(message: string = 'Request timeout', details?: Record<string, any>) {
    super(ErrorCode.TIMEOUT, 504, message, details, 'Request took too long. Please try again.', true);
  }
}

// Error handler helper for Express
export function sendErrorResponse(
  res: Response,
  error: Error | AppError,
  requestId?: string,
  status?: number,
): void {
  let appError: AppError;

  if (error instanceof AppError) {
    appError = error;
  } else {
    appError = new InternalError(error.message);
  }

  const response = {
    error: {
      code: appError.code,
      message: appError.message,
      userMessage: appError.userMessage || appError.message,
      details: appError.details,
    },
    status: status || appError.status,
    timestamp: new Date().toISOString(),
    requestId: requestId,
    retryAfter: appError.retryAfter,
  };

  if (appError.retryAfter) {
    res.set('Retry-After', String(appError.retryAfter));
  }

  res.status(status || appError.status).json(response);
}

// Backward compatibility
export const badRequest = (m: string, code?: string) => new AppError(code ? ErrorCode[code as keyof typeof ErrorCode] : ErrorCode.INVALID_INPUT, 400, m);
export const unauthorized = (m = 'Unauthorized') => new AppError(ErrorCode.AUTH_UNAUTHORIZED, 401, m);
export const forbidden = (m = 'Forbidden') => new AppError(ErrorCode.FORBIDDEN, 403, m);
export const notFound = (m = 'Not found') => new AppError(ErrorCode.NOT_FOUND, 404, m);
export const conflict = (m: string) => new AppError(ErrorCode.CONFLICT, 409, m);
export const serviceUnavailable = (m: string, code?: string) => new AppError(code ? ErrorCode[code as keyof typeof ErrorCode] : ErrorCode.SERVICE_UNAVAILABLE, 503, m);
