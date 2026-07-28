/**
 * Generic API Retry Wrapper with Exponential Backoff
 * Used for Google APIs, Evolution API, and other external services
 */

import { logger } from './logger.js';

export interface RetryOptions {
  maxRetries?: number; // Default: 3
  initialDelayMs?: number; // Default: 1000 (1 second)
  maxDelayMs?: number; // Default: 10000 (10 seconds)
  backoffMultiplier?: number; // Default: 2
  shouldRetry?: (error: unknown, attempt: number) => boolean; // Custom retry logic
  name?: string; // For logging
}

/**
 * Retry a function with exponential backoff
 * Useful for transient failures in external APIs
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const {
    maxRetries = 3,
    initialDelayMs = 1000,
    maxDelayMs = 10000,
    backoffMultiplier = 2,
    shouldRetry = isTransientError,
    name = 'API call',
  } = options;

  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      // Check if error is retryable
      if (!shouldRetry(error, attempt)) {
        logger.warn(`${name}: Non-retryable error, stopping retries`, {
          attempt,
          error: lastError.message,
        });
        throw error;
      }

      // Don't sleep after the last attempt
      if (attempt < maxRetries) {
        const delayMs = calculateBackoff(attempt, initialDelayMs, maxDelayMs, backoffMultiplier);
        logger.info(`${name}: Retrying after ${delayMs}ms`, {
          attempt: attempt + 1,
          maxRetries,
          error: lastError.message,
        });
        await sleep(delayMs);
      }
    }
  }

  throw lastError || new Error(`${name} failed after ${maxRetries} retries`);
}

/**
 * Determine if an error is transient and retryable
 */
function isTransientError(error: unknown): boolean {
  if (error instanceof Error) {
    const message = error.message.toLowerCase();

    // Network errors
    if (message.includes('econnrefused') || message.includes('econnreset') || message.includes('etimedout')) {
      return true;
    }

    // Timeout errors
    if (message.includes('timeout') || message.includes('timed out')) {
      return true;
    }
  }

  // Check for HTTP errors
  if (typeof error === 'object' && error !== null) {
    const err = error as any;
    const status = err.response?.status ?? err.status;

    if (typeof status === 'number') {
      // Retry on rate limiting and server errors
      return status === 429 || (status >= 500 && status < 600);
    }
  }

  return false;
}

/**
 * Calculate exponential backoff with jitter
 */
function calculateBackoff(attempt: number, initialDelayMs: number, maxDelayMs: number, multiplier: number): number {
  const exponentialDelay = initialDelayMs * Math.pow(multiplier, attempt);
  // Add jitter: 0-50% variation
  const jitter = exponentialDelay * Math.random() * 0.5;
  return Math.min(exponentialDelay + jitter, maxDelayMs);
}

/**
 * Sleep utility
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Retry configuration presets for common services
 */
export const RETRY_PRESETS = {
  google: {
    maxRetries: 3,
    initialDelayMs: 500,
    maxDelayMs: 5000,
    backoffMultiplier: 2,
    name: 'Google API',
  },
  evolution: {
    maxRetries: 2,
    initialDelayMs: 1000,
    maxDelayMs: 5000,
    backoffMultiplier: 2,
    name: 'Evolution API',
  },
  aggressive: {
    maxRetries: 5,
    initialDelayMs: 1000,
    maxDelayMs: 30000,
    backoffMultiplier: 2,
    name: 'API call',
  },
} as const;
