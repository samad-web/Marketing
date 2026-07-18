/**
 * Standardized application error types with consistent structure
 */

export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public code: string,
    public details?: Record<string, any>
  ) {
    super(message);
    this.name = 'AppError';
  }
}

// 400 - Bad Request
export class ValidationError extends AppError {
  constructor(message: string, details?: Record<string, any>) {
    super(400, message, 'VALIDATION_ERROR', details);
    this.name = 'ValidationError';
  }
}

export class BadRequestError extends AppError {
  constructor(message: string, details?: Record<string, any>) {
    super(400, message, 'BAD_REQUEST', details);
    this.name = 'BadRequestError';
  }
}

// 401 - Unauthorized
export class AuthenticationError extends AppError {
  constructor(message: string = 'Unauthorized', details?: Record<string, any>) {
    super(401, message, 'AUTHENTICATION_ERROR', details);
    this.name = 'AuthenticationError';
  }
}

// 403 - Forbidden
export class AuthorizationError extends AppError {
  constructor(message: string = 'Forbidden', details?: Record<string, any>) {
    super(403, message, 'AUTHORIZATION_ERROR', details);
    this.name = 'AuthorizationError';
  }
}

// 404 - Not Found
export class NotFoundError extends AppError {
  constructor(message: string, details?: Record<string, any>) {
    super(404, message, 'NOT_FOUND', details);
    this.name = 'NotFoundError';
  }
}

// 409 - Conflict
export class ConflictError extends AppError {
  constructor(message: string, details?: Record<string, any>) {
    super(409, message, 'CONFLICT', details);
    this.name = 'ConflictError';
  }
}

// 429 - Too Many Requests
export class RateLimitError extends AppError {
  constructor(message: string = 'Too many requests', details?: Record<string, any>) {
    super(429, message, 'RATE_LIMIT_EXCEEDED', details);
    this.name = 'RateLimitError';
  }
}

// 500 - Internal Server Error
export class InternalError extends AppError {
  constructor(message: string, details?: Record<string, any>) {
    super(500, message, 'INTERNAL_ERROR', details);
    this.name = 'InternalError';
  }
}

// 502 - Bad Gateway
export class ExternalServiceError extends AppError {
  constructor(
    message: string,
    public serviceName: string,
    details?: Record<string, any>
  ) {
    super(502, message, 'EXTERNAL_SERVICE_ERROR', details);
    this.name = 'ExternalServiceError';
  }
}

// 503 - Service Unavailable
export class ServiceUnavailableError extends AppError {
  constructor(message: string, details?: Record<string, any>) {
    super(503, message, 'SERVICE_UNAVAILABLE', details);
    this.name = 'ServiceUnavailableError';
  }
}

// Timeout
export class TimeoutError extends AppError {
  constructor(message: string, details?: Record<string, any>) {
    super(504, message, 'TIMEOUT', details);
    this.name = 'TimeoutError';
  }
}

// Helper to check if error is AppError
export function isAppError(err: unknown): err is AppError {
  return err instanceof AppError;
}

// Helper to get error details for logging
export function getErrorDetails(err: unknown): Record<string, any> {
  if (isAppError(err)) {
    return {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      details: err.details,
    };
  }

  if (err instanceof Error) {
    return {
      statusCode: 500,
      code: 'UNKNOWN_ERROR',
      message: err.message,
      stack: err.stack,
    };
  }

  return {
    statusCode: 500,
    code: 'UNKNOWN_ERROR',
    message: String(err),
  };
}
