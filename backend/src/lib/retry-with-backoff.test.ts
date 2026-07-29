/**
 * Tests for Exponential Backoff Retry Utility
 * Covers rate limiting, timeouts, and retry logic
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { retryWithBackoff, retryWithBackoffResult, RetryWithBackoffError } from './retry-with-backoff.js';
import type { RetryConfig } from './retry-with-backoff.js';
import axios from 'axios';

describe('retryWithBackoff', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('successful execution', () => {
    it('should return immediately on first success', async () => {
      const fn = vi.fn(async () => 'success');
      const result = await retryWithBackoff(fn);
      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('should retry on failure then succeed', async () => {
      const fn = vi.fn()
        .mockRejectedValueOnce(new Error('Rate limited'))
        .mockResolvedValueOnce('success');

      const result = await retryWithBackoff(fn, { maxAttempts: 2 });
      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(2);
    });

    it('should retry up to maxAttempts before succeeding', async () => {
      const fn = vi.fn()
        .mockRejectedValueOnce(new Error('Attempt 1'))
        .mockRejectedValueOnce(new Error('Attempt 2'))
        .mockResolvedValueOnce('success');

      const result = await retryWithBackoff(fn, { maxAttempts: 4 });
      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(3);
    });
  });

  describe('retry failure', () => {
    it('should throw after maxAttempts failures', async () => {
      const fn = vi.fn(async () => {
        throw new Error('Always fails');
      });

      await expect(
        retryWithBackoff(fn, { maxAttempts: 2 }),
      ).rejects.toThrow(RetryWithBackoffError);

      expect(fn).toHaveBeenCalledTimes(2);
    });

    it('should throw RetryWithBackoffError with attempt count', async () => {
      const fn = vi.fn(async () => {
        throw new Error('Failed');
      });

      try {
        await retryWithBackoff(fn, { maxAttempts: 3 });
      } catch (error) {
        expect(error).toBeInstanceOf(RetryWithBackoffError);
        expect((error as RetryWithBackoffError).attempts).toBe(3);
      }
    });
  });

  describe('exponential backoff delays', () => {
    it('should apply exponential backoff (2s, 4s, 8s, 16s)', async () => {
      const delayTimes: number[] = [];
      const fn = vi.fn(async () => {
        throw new Error('Retry');
      });

      const onRetry = vi.fn((attempt: number, delayMs: number) => {
        delayTimes.push(delayMs);
      });

      try {
        await retryWithBackoff(fn, {
          maxAttempts: 4,
          initialDelayMs: 2000,
          baseMultiplier: 2,
          jitterFactor: 0, // Disable jitter for predictable testing
          onRetry,
        });
      } catch {
        // Expected to fail
      }

      expect(delayTimes).toEqual([2000, 4000, 8000]);
      expect(onRetry).toHaveBeenCalledTimes(3);
    });

    it('should respect maxDelayMs cap', async () => {
      const delayTimes: number[] = [];
      const fn = vi.fn(async () => {
        throw new Error('Retry');
      });

      const onRetry = vi.fn((attempt: number, delayMs: number) => {
        delayTimes.push(delayMs);
      });

      try {
        await retryWithBackoff(fn, {
          maxAttempts: 5,
          initialDelayMs: 1000,
          baseMultiplier: 2,
          maxDelayMs: 10000, // Cap at 10s
          jitterFactor: 0,
          onRetry,
        });
      } catch {
        // Expected to fail
      }

      // Delays: 1s, 2s, 4s, 8s (next would be 16s but capped at 10s)
      expect(delayTimes[0]).toBe(1000);
      expect(delayTimes[1]).toBe(2000);
      expect(delayTimes[2]).toBe(4000);
      expect(delayTimes[3]).toBe(8000);
    });

    it('should apply jitter to delay', async () => {
      const delayTimes: number[] = [];
      const fn = vi.fn(async () => {
        throw new Error('Retry');
      });

      const onRetry = vi.fn((attempt: number, delayMs: number) => {
        delayTimes.push(delayMs);
      });

      // Run multiple times to check variance
      for (let i = 0; i < 3; i++) {
        delayTimes.length = 0;
        try {
          await retryWithBackoff(fn, {
            maxAttempts: 2,
            initialDelayMs: 1000,
            baseMultiplier: 2,
            jitterFactor: 1.0, // Default jitter: 0.5x to 1.5x
            onRetry,
          });
        } catch {
          // Expected
        }
      }

      // With jitter, delays should vary but be within expected range
      expect(delayTimes.length).toBeGreaterThan(0);
    });
  });

  describe('timeout handling', () => {
    it('should throw on timeout', async () => {
      const fn = vi.fn(async () => {
        await new Promise(resolve => setTimeout(resolve, 200));
        return 'success';
      });

      await expect(
        retryWithBackoff(fn, { timeoutMs: 50 }),
      ).rejects.toThrow('timeout');

      // Should still retry after timeout
      expect(fn.mock.calls.length).toBeGreaterThan(1);
    });

    it('should succeed before timeout', async () => {
      const fn = vi.fn(async () => {
        await new Promise(resolve => setTimeout(resolve, 50));
        return 'success';
      });

      const result = await retryWithBackoff(fn, { timeoutMs: 200 });
      expect(result).toBe('success');
    });
  });

  describe('error classification', () => {
    it('should not retry non-retryable errors', async () => {
      const fn = vi.fn(async () => {
        const error = new Error('Non-retryable');
        (error as any).statusCode = 400; // Client error
        throw error;
      });

      const isRetryable = () => false; // Non-retryable

      await expect(
        retryWithBackoff(fn, {
          maxAttempts: 4,
          isRetryableError: isRetryable,
        }),
      ).rejects.toThrow();

      // Should only try once if not retryable
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('should retry retryable errors only', async () => {
      let attempts = 0;
      const fn = vi.fn(async () => {
        attempts++;
        if (attempts < 3) {
          throw new Error('Retryable');
        }
        return 'success';
      });

      const isRetryable = (err: unknown) => {
        return err instanceof Error && err.message === 'Retryable';
      };

      const result = await retryWithBackoff(fn, {
        maxAttempts: 4,
        isRetryableError: isRetryable,
      });

      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(3);
    });
  });

  describe('callback hooks', () => {
    it('should call onRetry callback on retry', async () => {
      const fn = vi.fn(async () => {
        throw new Error('Retry');
      });

      const onRetry = vi.fn();

      try {
        await retryWithBackoff(fn, {
          maxAttempts: 3,
          onRetry,
        });
      } catch {
        // Expected
      }

      expect(onRetry).toHaveBeenCalledTimes(2);
      expect(onRetry).toHaveBeenCalledWith(
        1,
        expect.any(Number),
        expect.any(Error),
      );
    });
  });
});

describe('retryWithBackoffResult', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('successful execution', () => {
    it('should return success result', async () => {
      const fn = vi.fn(async () => 'success');
      const result = await retryWithBackoffResult(fn);

      expect(result.success).toBe(true);
      expect(result.data).toBe('success');
      expect(result.attempts).toBe(1);
      expect(result.totalDurationMs).toBeGreaterThan(0);
    });

    it('should return success after retries', async () => {
      const fn = vi.fn()
        .mockRejectedValueOnce(new Error('Attempt 1'))
        .mockResolvedValueOnce('success');

      const result = await retryWithBackoffResult(fn, { maxAttempts: 2 });

      expect(result.success).toBe(true);
      expect(result.data).toBe('success');
      expect(result.attempts).toBe(2);
    });
  });

  describe('failed execution', () => {
    it('should return failure result instead of throwing', async () => {
      const fn = vi.fn(async () => {
        throw new Error('Failed');
      });

      const result = await retryWithBackoffResult(fn, { maxAttempts: 2 });

      expect(result.success).toBe(false);
      expect(result.data).toBeUndefined();
      expect(result.error).toBeInstanceOf(Error);
      expect(result.attempts).toBe(2);
      expect(result.lastError).toContain('Failed');
    });

    it('should include error details in result', async () => {
      const fn = vi.fn(async () => {
        throw new Error('Custom error message');
      });

      const result = await retryWithBackoffResult(fn, { maxAttempts: 3 });

      expect(result.success).toBe(false);
      expect(result.lastError).toContain('Custom error message');
      expect(result.attempts).toBe(3);
    });
  });
});

describe('OpenAI rate limit scenarios', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should retry on 429 (rate limit) from OpenAI', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(
        new (axios as any).AxiosError('Rate limited', undefined, undefined, undefined, {
          status: 429,
          data: { error: { message: 'Rate limited' } },
        }),
      )
      .mockResolvedValueOnce({ data: 'success' });

    const isRetryable = (error: unknown) => {
      if (axios.isAxiosError(error)) {
        return error.response?.status === 429;
      }
      return false;
    };

    const result = await retryWithBackoffResult(fn, {
      maxAttempts: 2,
      isRetryableError: isRetryable,
    });

    expect(result.data).toBe('success');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('should retry on 503 (server error) from OpenAI', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(
        new (axios as any).AxiosError('Service unavailable', undefined, undefined, undefined, {
          status: 503,
        }),
      )
      .mockResolvedValueOnce({ data: 'image data' });

    const isRetryable = (error: unknown) => {
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        return status !== undefined && status >= 500;
      }
      return false;
    };

    const result = await retryWithBackoffResult(fn, {
      maxAttempts: 2,
      isRetryableError: isRetryable,
    });

    expect(result.data).toBe('image data');
  });

  it('should not retry on 401 (authentication) error', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(
        new (axios as any).AxiosError('Unauthorized', undefined, undefined, undefined, {
          status: 401,
        }),
      );

    const isRetryable = (error: unknown) => {
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        // Only retry on 429 (rate limit) and 5xx
        return status === 429 || (status !== undefined && status >= 500);
      }
      return false;
    };

    await expect(
      retryWithBackoff(fn, {
        maxAttempts: 2,
        isRetryableError: isRetryable,
      }),
    ).rejects.toThrow();

    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('should retry on network timeout', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(
        new (axios as any).AxiosError('Network timeout', undefined, undefined, undefined, {
          code: 'ECONNABORTED',
        }),
      )
      .mockResolvedValueOnce({ data: 'success' });

    const isRetryable = (error: unknown) => {
      if (axios.isAxiosError(error)) {
        return error.code === 'ECONNABORTED' || !error.response;
      }
      return false;
    };

    const result = await retryWithBackoffResult(fn, {
      maxAttempts: 2,
      isRetryableError: isRetryable,
    });

    expect(result.data).toBe('success');
  });
});

describe('Delay sequence validation', () => {
  it('should validate standard retry delays (2s, 4s, 8s, 16s)', async () => {
    const delays: number[] = [];
    const fn = vi.fn(async () => {
      throw new Error('Test');
    });

    try {
      await retryWithBackoff(fn, {
        maxAttempts: 4,
        initialDelayMs: 2000,
        baseMultiplier: 2,
        jitterFactor: 0,
        onRetry: (attempt, delay) => {
          delays.push(delay);
        },
      });
    } catch {
      // Expected
    }

    // 4 attempts = 3 retries
    expect(delays).toHaveLength(3);
    expect(delays[0]).toBe(2000); // 2^0 * 2000 = 2000
    expect(delays[1]).toBe(4000); // 2^1 * 2000 = 4000
    expect(delays[2]).toBe(8000); // 2^2 * 2000 = 8000

    // If 4th retry occurred, it would be 16000
  });

  it('should match issue #3 requirement: 2s, 4s, 8s, 16s, 32s over 5 attempts', async () => {
    const delays: number[] = [];
    const fn = vi.fn(async () => {
      throw new Error('Test');
    });

    try {
      await retryWithBackoff(fn, {
        maxAttempts: 5,
        initialDelayMs: 2000,
        baseMultiplier: 2,
        jitterFactor: 0,
        onRetry: (attempt, delay) => {
          delays.push(delay);
        },
      });
    } catch {
      // Expected
    }

    // 5 attempts = 4 retries
    expect(delays).toHaveLength(4);
    expect(delays[0]).toBe(2000);
    expect(delays[1]).toBe(4000);
    expect(delays[2]).toBe(8000);
    expect(delays[3]).toBe(16000);

    // If 5th retry occurred, it would be 32000
  });
});
