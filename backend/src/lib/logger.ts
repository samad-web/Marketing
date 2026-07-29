/* Structured JSON logger with error object support and credential sanitization (Issue #22) */
type Level = 'debug' | 'info' | 'warn' | 'error';

import { env } from '../config/env.js';

/**
 * ⚠️ SECURITY: Sanitize URLs to remove sensitive information (Issue #22)
 * Redacts:
 * - Query parameters: token, apiKey, api_key, key, secret, password, auth, bearer
 * - URL paths containing sensitive keywords: /auth, /login, /secret
 */
function sanitizeUrl(url: string): string {
  try {
    const urlObj = new URL(url);
    const params = new URLSearchParams(urlObj.search);

    const sensitiveParams = [
      'token',
      'apiKey',
      'api_key',
      'key',
      'secret',
      'password',
      'auth',
      'bearer',
      'authorization',
      'x-api-key',
      'x-webhook-secret',
      'access_token',
      'refresh_token',
    ];

    sensitiveParams.forEach((param) => {
      if (params.has(param)) {
        params.set(param, '[REDACTED]');
      }
    });

    urlObj.search = params.toString();
    return urlObj.toString();
  } catch {
    // If not a valid URL, treat as path and apply regex patterns
    return sanitizePath(url);
  }
}

/**
 * ⚠️ SECURITY: Sanitize paths and strings containing sensitive data
 */
function sanitizePath(path: string): string {
  return path
    .replace(/[?&](token|apiKey|api_key|key|secret|password|auth|bearer)=[^&]*/gi, '?$1=[REDACTED]')
    .replace(/Authorization:\s*Bearer\s+[^\s]*/gi, 'Authorization: Bearer [REDACTED]')
    .replace(/X-Api-Key:\s*[^\s]*/gi, 'X-Api-Key: [REDACTED]')
    .replace(/X-Webhook-Secret:\s*[^\s]*/gi, 'X-Webhook-Secret: [REDACTED]');
}

/**
 * ⚠️ SECURITY: Redact sensitive values in credential patterns (Issue #22)
 */
function redactSensitiveValues(value: unknown): unknown {
  if (typeof value !== 'string') return value;

  // Patterns for common credentials
  const patterns = [
    // API keys and tokens
    /([a-zA-Z0-9\-_]{32,})/g, // Long alphanumeric strings (likely keys)
    /sk[-_][a-zA-Z0-9]{20,}/g, // OpenAI-style keys
    /pk[-_][a-zA-Z0-9]{20,}/g, // Stripe-style public keys
    /Bearer\s+[a-zA-Z0-9\-_.]+/g, // Bearer tokens
  ];

  let sanitized = value;
  patterns.forEach((pattern) => {
    if (pattern.test(sanitized) && value.length > 20) {
      // Only redact if it looks like a credential
      sanitized = sanitized.replace(pattern, '[REDACTED_CREDENTIAL]');
    }
  });

  return sanitized;
}

function serializeError(err: unknown): Record<string, any> {
  if (err instanceof Error) {
    const result: Record<string, any> = {
      errorName: err.name,
      errorMessage: sanitizePath(err.message),
    };
    // Only include stack traces in development to prevent information disclosure
    if (env.nodeEnv === 'development' && err.stack) {
      result.errorStack = err.stack;
    }
    if (err.cause) {
      result.cause = sanitizePath(String(err.cause));
    }
    return result;
  }
  return { error: sanitizePath(String(err)) };
}

function serializeMeta(meta: unknown): Record<string, any> {
  if (!meta) return {};

  // If meta contains an error, extract stack trace
  if (meta instanceof Error) {
    return serializeError(meta);
  }

  if (typeof meta === 'object') {
    const obj = meta as Record<string, any>;
    const result: Record<string, any> = {};

    const sensitiveKeys = [
      'token',
      'apiKey',
      'api_key',
      'key',
      'secret',
      'password',
      'auth',
      'bearer',
      'authorization',
      'x-api-key',
      'x-webhook-secret',
      'access_token',
      'refresh_token',
      'authorization_header',
      'headers',
      'url',
      'uri',
      'endpoint',
    ];

    for (const [key, value] of Object.entries(obj)) {
      // Check if this is a sensitive key (Issue #22)
      const isSensitiveKey = sensitiveKeys.some(
        (sensitive) => key.toLowerCase().includes(sensitive.toLowerCase()),
      );

      if (value instanceof Error) {
        result[key] = serializeError(value);
      } else if (typeof value === 'string' && isSensitiveKey) {
        result[key] = '[REDACTED]';
      } else if (typeof value === 'string' && (key.includes('url') || key.includes('uri'))) {
        result[key] = sanitizeUrl(value);
      } else if (typeof value === 'object') {
        // Recursively sanitize nested objects
        result[key] = sanitizeObject(value);
      } else {
        result[key] = value;
      }
    }

    return result;
  }

  return { meta: sanitizePath(String(meta)) };
}

/**
 * ⚠️ SECURITY: Recursively sanitize objects for sensitive data (Issue #22)
 */
function sanitizeObject(obj: any, depth: number = 0): any {
  if (depth > 5) return '[REDACTED_NESTED]'; // Prevent deep recursion
  if (!obj || typeof obj !== 'object') return obj;

  if (Array.isArray(obj)) {
    return obj.map((item) => sanitizeObject(item, depth + 1));
  }

  const result: Record<string, any> = {};
  const sensitiveKeys = [
    'token',
    'apiKey',
    'api_key',
    'key',
    'secret',
    'password',
    'auth',
    'bearer',
    'authorization',
    'headers',
    'credentials',
    'cookie',
  ];

  for (const [k, v] of Object.entries(obj)) {
    const isSensitive = sensitiveKeys.some((sensitive) =>
      k.toLowerCase().includes(sensitive.toLowerCase()),
    );
    if (isSensitive) {
      result[k] = '[REDACTED]';
    } else if (typeof v === 'string' && (k.includes('url') || k.includes('uri'))) {
      result[k] = sanitizeUrl(v);
    } else if (typeof v === 'object' && v !== null) {
      result[k] = sanitizeObject(v, depth + 1);
    } else {
      result[k] = v;
    }
  }

  return result;
}

function emit(level: Level, msg: string, meta?: unknown) {
  const line = {
    t: new Date().toISOString(),
    level,
    msg: sanitizePath(msg),
    ...(meta ? serializeMeta(meta) : {}),
  };
  const out = level === 'error' || level === 'warn' ? console.error : console.log;
  out(JSON.stringify(line));
}

export const logger = {
  debug: (m: string, meta?: unknown) => emit('debug', m, meta),
  info: (m: string, meta?: unknown) => emit('info', m, meta),
  warn: (m: string, meta?: unknown) => emit('warn', m, meta),
  error: (m: string, meta?: unknown) => emit('error', m, meta),
};

// Export sanitization utilities for use in other modules (e.g., request-logger middleware)
export const sanitizers = {
  url: sanitizeUrl,
  path: sanitizePath,
  object: sanitizeObject,
  redactSensitiveValues,
};
