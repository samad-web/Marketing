/**
 * Retry Configuration Constants
 * Centralized settings for exponential backoff across all services
 */

import { RetryConfig } from '../lib/retry-with-backoff.js';
import axios from 'axios';

/**
 * Standard retry configuration
 * Delays: 2s, 4s, 8s, 16s (4 attempts max)
 */
export const RETRY_CONFIG_STANDARD: RetryConfig = {
  maxAttempts: 4,
  initialDelayMs: 2000, // 2 seconds
  maxDelayMs: 32000, // 32 seconds (not reached with 4 attempts: 2s, 4s, 8s, 16s)
  baseMultiplier: 2, // exponential: 2^attempt
  jitterFactor: 1.0, // no jitter by default
};

/**
 * Aggressive retry configuration (for critical operations)
 * Delays: 1s, 2s, 4s, 8s, 16s (5 attempts max)
 */
export const RETRY_CONFIG_AGGRESSIVE: RetryConfig = {
  maxAttempts: 5,
  initialDelayMs: 1000, // 1 second
  maxDelayMs: 32000,
  baseMultiplier: 2,
  jitterFactor: 1.0,
};

/**
 * Quick retry configuration (for transient failures)
 * Delays: 100ms, 200ms, 400ms (3 attempts max)
 */
export const RETRY_CONFIG_QUICK: RetryConfig = {
  maxAttempts: 3,
  initialDelayMs: 100,
  maxDelayMs: 1000,
  baseMultiplier: 2,
  jitterFactor: 1.0,
};

/**
 * OpenAI-specific retry configuration
 * Optimized for rate limiting and server errors
 * Delays: 2s, 4s, 8s, 16s (4 attempts max)
 */
export const RETRY_CONFIG_OPENAI = {
  ...RETRY_CONFIG_STANDARD,
  timeoutMs: 60000, // 60 second timeout for OpenAI calls
  isRetryableError: (error: unknown): boolean => {
    // Retry on rate limit (429) and server errors (5xx)
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      if (status === 429) return true; // Rate limit
      if (status && status >= 500) return true; // Server errors
      if (!error.response) return true; // Network error
    }
    return false;
  },
};

/**
 * Google API retry configuration
 * Optimized for Google Sheets/Drive APIs
 * Delays: 1s, 2s, 4s, 8s (4 attempts max)
 */
export const RETRY_CONFIG_GOOGLE = {
  ...RETRY_CONFIG_AGGRESSIVE,
  timeoutMs: 30000, // 30 second timeout
  isRetryableError: (error: unknown): boolean => {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      // Retry on: 429 (rate limit), 500-599 (server errors), no response (network)
      if (status === 429) return true;
      if (status && status >= 500) return true;
      if (!error.response) return true;
    }
    return false;
  },
};

/**
 * Image generation retry configuration (DALL-E specific)
 * For image operations: 2s, 4s, 8s, 16s (4 attempts)
 */
export const RETRY_CONFIG_IMAGE = {
  ...RETRY_CONFIG_STANDARD,
  timeoutMs: 120000, // 2 minute timeout for image generation
  isRetryableError: (error: unknown): boolean => {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      // Retry on rate limit (429), server errors (5xx), and network timeouts
      if (status === 429) return true;
      if (status && status >= 500) return true;
      if (!error.response) return true;
      // Don't retry on client errors (4xx except 429)
      return false;
    }
    // Retry on timeout and network errors
    if (error instanceof Error && error.message.includes('timeout')) {
      return true;
    }
    return true; // Default: retry unknown errors
  },
};

/**
 * Get retry configuration by type
 */
export function getRetryConfig(type: 'standard' | 'aggressive' | 'quick' | 'openai' | 'google' | 'image'): RetryConfig {
  const configs: Record<string, RetryConfig> = {
    standard: RETRY_CONFIG_STANDARD,
    aggressive: RETRY_CONFIG_AGGRESSIVE,
    quick: RETRY_CONFIG_QUICK,
    openai: RETRY_CONFIG_OPENAI,
    google: RETRY_CONFIG_GOOGLE,
    image: RETRY_CONFIG_IMAGE,
  };
  return configs[type] || RETRY_CONFIG_STANDARD;
}

/**
 * Retry delay sequence for reference
 * With 4 attempts and 2x multiplier starting at 2s:
 * Attempt 1: 2s
 * Attempt 2: 4s
 * Attempt 3: 8s
 * Attempt 4: 16s
 * Total max time: 30s (2+4+8+16)
 */
export const RETRY_DELAY_SEQUENCE = {
  maxAttempts: 4,
  delays: [2000, 4000, 8000, 16000],
  totalMaxMs: 30000,
  description: '4 attempts with exponential backoff (2s → 4s → 8s → 16s)',
};
