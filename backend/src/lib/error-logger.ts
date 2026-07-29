/**
 * Error Logging Utility (Issue #26)
 *
 * Provides standardized error logging with proper stack trace preservation.
 * Prevents losing critical debugging information that occurs when converting
 * errors to strings.
 *
 * Usage:
 *   - logErrorWithContext(logger, 'Operation failed', err, { clientId, attempt: 1 })
 *   - logErrorWithCode(logger, 'Database error', err, 'DB_001', { table: 'users' })
 */

export interface ErrorContext {
  [key: string]: any;
}

export interface ErrorLogOptions {
  /** Additional context data to include */
  context?: ErrorContext;
  /** Error code for tracking/categorization */
  code?: string;
  /** Operation name for grouping related errors */
  operation?: string;
  /** Attempt number if retrying */
  attempt?: number;
  /** Should throw the error after logging */
  throw?: boolean;
}

/**
 * Extract error details including stack trace, code, cause, and message.
 * Properly handles Error objects vs other types thrown.
 */
function extractErrorDetails(err: unknown): {
  message: string;
  stack?: string;
  code?: string;
  cause?: string;
  name: string;
} {
  if (err instanceof Error) {
    return {
      message: err.message,
      stack: err.stack,
      code: (err as any).code,
      cause: err.cause ? String(err.cause) : undefined,
      name: err.name,
    };
  }

  if (typeof err === 'object' && err !== null) {
    const obj = err as any;
    return {
      message: obj.message || String(err),
      stack: obj.stack,
      code: obj.code,
      cause: obj.cause ? String(obj.cause) : undefined,
      name: obj.name || 'UnknownError',
    };
  }

  return {
    message: String(err),
    name: 'UnknownError',
  };
}

/**
 * Log error with full context and stack trace preservation.
 *
 * Example:
 *   try {
 *     await operation();
 *   } catch (err) {
 *     logErrorWithContext(logger, 'Operation failed', err, { clientId });
 *   }
 */
export function logErrorWithContext(
  logger: Logger,
  message: string,
  err: unknown,
  context?: ErrorContext,
): void {
  const errorDetails = extractErrorDetails(err);

  logger.error(message, {
    error: {
      name: errorDetails.name,
      message: errorDetails.message,
      stack: errorDetails.stack,
      code: errorDetails.code,
      cause: errorDetails.cause,
    },
    ...(context && { context }),
  });
}

/**
 * Log error with error code for tracking/categorization.
 *
 * Example:
 *   logErrorWithCode(logger, 'Database query failed', err, 'DB_001', {
 *     table: 'users',
 *     operation: 'findUnique'
 *   })
 */
export function logErrorWithCode(
  logger: Logger,
  message: string,
  err: unknown,
  code: string,
  context?: ErrorContext,
): void {
  const errorDetails = extractErrorDetails(err);

  logger.error(message, {
    errorCode: code,
    error: {
      name: errorDetails.name,
      message: errorDetails.message,
      stack: errorDetails.stack,
      code: errorDetails.code,
      cause: errorDetails.cause,
    },
    ...(context && { context }),
  });
}

/**
 * Log error with operation tracking for retry scenarios.
 *
 * Example:
 *   for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
 *     try {
 *       return await operation();
 *     } catch (err) {
 *       logErrorWithOperation(logger, 'Generate image failed', err, {
 *         operation: 'imageGeneration',
 *         attempt,
 *         maxAttempts: MAX_RETRIES,
 *         clientId
 *       });
 *       if (attempt === MAX_RETRIES) throw err;
 *     }
 *   }
 */
export function logErrorWithOperation(
  logger: Logger,
  message: string,
  err: unknown,
  options: {
    operation: string;
    attempt?: number;
    maxAttempts?: number;
    context?: ErrorContext;
  },
): void {
  const errorDetails = extractErrorDetails(err);

  logger.error(message, {
    operation: options.operation,
    ...(options.attempt && { attempt: options.attempt }),
    ...(options.maxAttempts && { maxAttempts: options.maxAttempts }),
    error: {
      name: errorDetails.name,
      message: errorDetails.message,
      stack: errorDetails.stack,
      code: errorDetails.code,
      cause: errorDetails.cause,
    },
    ...(options.context && { context: options.context }),
  });
}

/**
 * Convenience wrapper for logging and rethrowing.
 *
 * Example:
 *   try {
 *     await operation();
 *   } catch (err) {
 *     logAndRethrow(logger, 'Operation failed', err, { clientId });
 *   }
 */
export function logAndRethrow(
  logger: Logger,
  message: string,
  err: unknown,
  context?: ErrorContext,
): never {
  logErrorWithContext(logger, message, err, context);
  throw err;
}

/**
 * Wrapper type for the logger to ensure it has error method.
 */
export interface Logger {
  error: (message: string, meta?: unknown) => void;
}
