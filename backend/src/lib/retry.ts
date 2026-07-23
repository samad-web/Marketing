import { logger } from './logger.js';
import { ExternalServiceError, TimeoutError } from './errors.js';

export interface RetryOptions {
  maxAttempts?: number;
  initialDelayMs?: number;
  maxDelayMs?: number;
  backoffMultiplier?: number;
  jitterFactor?: number;
  retryableErrors?: (err: unknown) => boolean;
  onRetry?: (attempt: number, error: unknown, delayMs: number) => void;
}

const DEFAULT_OPTIONS: Required<RetryOptions> = {
  maxAttempts: 3,
  initialDelayMs: 100,
  maxDelayMs: 10000,
  backoffMultiplier: 2,
  jitterFactor: 0.1,
  retryableErrors: isRetryableError,
  onRetry: (attempt, error, delayMs) => {
    logger.warn('Retrying after error', {
      attempt,
      delayMs,
      errorMessage: error instanceof Error ? error.message : String(error),
    });
  },
};

function isRetryableError(err: unknown): boolean {
  if (err instanceof ExternalServiceError) {
    return err.retryable ?? true;
  }
  if (err instanceof TimeoutError) {
    return true;
  }
  if (err instanceof Error) {
    const message = err.message.toLowerCase();
    // Network errors
    if (message.includes('econnreset') || message.includes('timeout') || message.includes('enotfound')) {
      return true;
    }
    // HTTP status codes
    if (message.includes('429') || message.includes('503') || message.includes('504')) {
      return true;
    }
  }
  return false;
}

function calculateDelay(
  attempt: number,
  options: Required<RetryOptions>,
): number {
  const exponentialDelay = options.initialDelayMs * Math.pow(options.backoffMultiplier, attempt - 1);
  const cappedDelay = Math.min(exponentialDelay, options.maxDelayMs);
  const jitter = cappedDelay * options.jitterFactor * Math.random();
  return Math.floor(cappedDelay + jitter);
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function retryAsync<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  let lastError: unknown;

  for (let attempt = 1; attempt <= opts.maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error: unknown) {
      lastError = error;

      if (!opts.retryableErrors(error)) {
        throw error;
      }

      if (attempt >= opts.maxAttempts) {
        break;
      }

      const delayMs = calculateDelay(attempt, opts);
      opts.onRetry(attempt, error, delayMs);
      await sleep(delayMs);
    }
  }

  throw lastError;
}

export async function retryWithTimeout<T>(
  fn: () => Promise<T>,
  timeoutMs: number = 30000,
  options: RetryOptions = {},
): Promise<T> {
  return retryAsync(
    () => Promise.race([
      fn(),
      new Promise<T>((_, reject) =>
        setTimeout(() => reject(new TimeoutError()), timeoutMs),
      ),
    ]),
    options,
  );
}

// OpenAI specific retry wrapper
export async function retryOpenAi<T>(
  fn: () => Promise<T>,
  options: Partial<RetryOptions> = {},
): Promise<T> {
  return retryAsync(fn, {
    maxAttempts: 4,
    initialDelayMs: 1000,
    maxDelayMs: 30000,
    backoffMultiplier: 2,
    retryableErrors: (err) => {
      if (err instanceof Error) {
        // Retry on rate limits and temporary server errors
        return err.message.includes('429') || err.message.includes('50');
      }
      return isRetryableError(err);
    },
    ...options,
  });
}

// Google Drive specific retry wrapper
export async function retryDrive<T>(
  fn: () => Promise<T>,
  options: Partial<RetryOptions> = {},
): Promise<T> {
  return retryAsync(fn, {
    maxAttempts: 3,
    initialDelayMs: 500,
    maxDelayMs: 15000,
    backoffMultiplier: 2,
    ...options,
  });
}

// Evolution API specific retry wrapper
export async function retryEvolution<T>(
  fn: () => Promise<T>,
  options: Partial<RetryOptions> = {},
): Promise<T> {
  return retryAsync(fn, {
    maxAttempts: 3,
    initialDelayMs: 300,
    maxDelayMs: 10000,
    backoffMultiplier: 2,
    ...options,
  });
}
