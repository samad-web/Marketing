import type { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';

/**
 * Validates CORS origin according to environment.
 * - Production: Strictly validates origin against configured list, rejects missing origins
 * - Development: Allows configured origins or any origin if list is empty
 */
export function corsMiddleware() {
  return cors({
    origin(origin, callback) {
      // Production: strict validation
      if (env.nodeEnv === 'production') {
        // Reject requests without Origin header in production (defense against form-based CSRF)
        if (!origin) {
          logger.warn('Request without Origin header in production', { path: '' });
          return callback(new Error('Origin header is required in production'));
        }

        // Check if origin is in the allowlist
        if (env.corsOrigins.includes(origin)) {
          return callback(null, true);
        }

        // Origin not in allowlist - reject with logging
        logger.warn('CORS rejection: origin not in allowlist', {
          origin,
          allowedOrigins: env.corsOrigins,
        });
        return callback(new Error(`Origin '${origin}' is not allowed`));
      }

      // Development: allow configured origins or any if empty
      if (!origin) {
        // Allow requests without Origin header in development (for curl, Postman, etc.)
        return callback(null, true);
      }

      // In development, if no origins configured, allow all (for convenience)
      if (env.corsOrigins.length === 0) {
        return callback(null, true);
      }

      // If origins are configured, validate against the list
      if (env.corsOrigins.includes(origin)) {
        return callback(null, true);
      }

      logger.debug('CORS rejection in development', {
        origin,
        allowedOrigins: env.corsOrigins,
      });
      return callback(new Error(`Origin '${origin}' is not in the configured list`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Requested-With'],
    exposedHeaders: ['Content-Length', 'X-RateLimit-Limit', 'X-RateLimit-Remaining', 'X-RateLimit-Reset'],
    maxAge: 86400, // 24 hours
    preflightContinue: false,
    optionsSuccessStatus: 200,
  });
}

/**
 * Validates that CORS_ORIGINS is properly configured for the environment.
 * Called during app initialization to catch configuration errors early.
 */
export function validateCorsConfig(): void {
  if (env.nodeEnv !== 'production') {
    if (env.corsOrigins.length === 0) {
      logger.info('⚠️  CORS allows all origins (development mode convenience setting)');
    }
    return;
  }

  // Production validation
  if (env.corsOrigins.length === 0) {
    throw new Error(
      '❌ CORS_ORIGINS must be configured in production. ' +
      'Set CORS_ORIGINS to a comma-separated list of trusted domains (e.g., "https://app.example.com,https://admin.example.com"). ' +
      'Leaving this empty would allow any origin to make requests to your API, enabling CSRF attacks.',
    );
  }

  // Validate that each origin is a valid URL
  const invalidOrigins: string[] = [];
  for (const origin of env.corsOrigins) {
    if (!isValidOrigin(origin)) {
      invalidOrigins.push(origin);
    }
  }

  if (invalidOrigins.length > 0) {
    throw new Error(
      `❌ Invalid CORS origins configured: ${invalidOrigins.join(', ')}. ` +
      'Each origin must be a valid URL (e.g., "https://example.com", not "example.com" or just a hostname).',
    );
  }

  logger.info('✅ CORS configuration validated', {
    originCount: env.corsOrigins.length,
    origins: env.corsOrigins,
  });
}

/**
 * Validates that a string is a valid CORS origin (must be a full URL with scheme and host).
 */
function isValidOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    // Valid origins must have a scheme (http/https) and a host
    return /^https?:$/.test(url.protocol) && url.host.length > 0;
  } catch {
    return false;
  }
}
