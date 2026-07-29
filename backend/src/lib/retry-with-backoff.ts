/**
 * Exponential Backoff Retry Utility
 * Handles retries with configurable exponential backoff, jitter, and error classification
 */

import { logger } from './logger.js';

export interface RetryConfig {
  maxAttempts: number;
  initialDelayMs: number;
  maxDelayMs: number;
  baseMultiplier: number;
  jitterFactor: number;
  timeoutMs?: number;
  isRetryableError?: (error: unknown) => boolean;
  onRetry?: (attempt: number, delayMs: number, error: unknown) => void;
}

export interface RetryResult<T> {
  success: boolean;
  data?: T;
  error?: Error;
  attempts: number;
  totalDurationMs: number;
  lastError?: string;
}

export class RetryWithBackoffError extends Error {
  constructor(
    message: string,
    public readonly attempts: number,
    public readonly lastError?: Error,
  ) {
    super(message);
    this.name = 'RetryWithBackoffError';
  }
}

/**
 * Retry a function with exponential backoff
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  config: Partial<RetryConfig> = {},
): Promise<T> {
  const finalConfig = getRetryConfig(config);
  const startTime = Date.now();
  let lastError: Error | undefined;

  for (let attempt = 0; attempt < finalConfig.maxAttempts; attempt++) {
    try {
      return await executeWithTimeout(fn, finalConfig.timeoutMs);
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      const isLastAttempt = attempt === finalConfig.maxAttempts - 1;
      const isRetryable = finalConfig.isRetryableError ? finalConfig.isRetryableError(error) : true;

      if (isLastAttempt || !isRetryable) {
        const totalDurationMs = Date.now() - startTime;
        logger.error('Retry exhausted or non-retryable error', {
          attempt: attempt + 1,
          totalAttempts: finalConfig.maxAttempts,
          isRetryable,
          totalDurationMs,
          error: lastError.message,
        });
        throw new RetryWithBackoffError(
          `Failed after ${attempt + 1} attempt(s): ${lastError.message}`,
          attempt + 1,
          lastError,
        );
      }

      const backoffMs = calculateExponentialBackoff(attempt, finalConfig);
      const totalDurationMs = Date.now() - startTime;

      logger.info('Retrying operation', {
        attempt: attempt + 1,
        nextAttempt: attempt + 2,
        backoffMs,
        totalDurationMs,
        error: lastError.message,
      });

      if (finalConfig.onRetry) {
        finalConfig.onRetry(attempt + 1, backoffMs, error);
      }

      await sleep(backoffMs);
    }
  }

  const totalDurationMs = Date.now() - startTime;
  throw new RetryWithBackoffError(
    `Operation failed after ${finalConfig.maxAttempts} attempts`,
    finalConfig.maxAttempts,
    lastError,
  );
}

/**
 * Retry a function and return a result object instead of throwing
 */
export async function retryWithBackoffResult<T>(
  fn: () => Promise<T>,
  config: Partial<RetryConfig> = {},
): Promise<RetryResult<T>> {
  const startTime = Date.now();
  const finalConfig = getRetryConfig(config);
  let lastError: Error | undefined;

  for (let attempt = 0; attempt < finalConfig.maxAttempts; attempt++) {
    try {
      const data = await executeWithTimeout(fn, finalConfig.timeoutMs);
      return {
        success: true,
        data,
        attempts: attempt + 1,
        totalDurationMs: Date.now() - startTime,
      };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      const isLastAttempt = attempt === finalConfig.maxAttempts - 1;
      const isRetryable = finalConfig.isRetryableError ? finalConfig.isRetryableError(error) : true;

      if (isLastAttempt || !isRetryable) {
        return {
          success: false,
          error: lastError,
          attempts: attempt + 1,
          totalDurationMs: Date.now() - startTime,
          lastError: lastError.message,
        };
      }

      const backoffMs = calculateExponentialBackoff(attempt, finalConfig);

      if (finalConfig.onRetry) {
        finalConfig.onRetry(attempt + 1, backoffMs, error);
      }

      await sleep(backoffMs);
    }
  }

  return {
    success: false,
    error: lastError,
    attempts: finalConfig.maxAttempts,
    totalDurationMs: Date.now() - startTime,
    lastError: lastError?.message,
  };
}

/**
 * Calculate exponential backoff with jitter
 * Formula: min(initialDelay * (baseMultiplier ^ attempt) * jitter, maxDelay)
 */
function calculateExponentialBackoff(attempt: number, config: RetryConfig): number {
  const exponentialDelay = config.initialDelayMs * Math.pow(config.baseMultiplier, attempt);
  const jitter = config.jitterFactor * (0.5 + Math.random() * 0.5); // 0.5x to 1.5x with default jitter
  const delayWithJitter = exponentialDelay * jitter;
  return Math.min(delayWithJitter, config.maxDelayMs);
}

/**
 * Execute a function with a timeout
 */
async function executeWithTimeout<T>(fn: () => Promise<T>, timeoutMs?: number): Promise<T> {
  if (!timeoutMs) return fn();

  return Promise.race([
    fn(),
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`Operation timeout after ${timeoutMs}ms`)), timeoutMs),
    ),
  ]);
}

/**
 * Sleep utility
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Merge user config with defaults
 */
function getRetryConfig(userConfig: Partial<RetryConfig>): RetryConfig {
  return {
    maxAttempts: userConfig.maxAttempts ?? 4,
    initialDelayMs: userConfig.initialDelayMs ?? 2000, // 2 seconds
    maxDelayMs: userConfig.maxDelayMs ?? 32000, // 32 seconds
    baseMultiplier: userConfig.baseMultiplier ?? 2,
    jitterFactor: userConfig.jitterFactor ?? 1.0,
    timeoutMs: userConfig.timeoutMs,
    isRetryableError: userConfig.isRetryableError,
    onRetry: userConfig.onRetry,
  };
}
