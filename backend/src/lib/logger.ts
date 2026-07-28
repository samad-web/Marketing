/* Structured JSON logger with error object support */
type Level = 'debug' | 'info' | 'warn' | 'error';

import { env } from '../config/env.js';

function serializeError(err: unknown): Record<string, any> {
  if (err instanceof Error) {
    const result: Record<string, any> = {
      errorName: err.name,
      errorMessage: err.message,
    };
    // Only include stack traces in development to prevent information disclosure
    if (env.nodeEnv === 'development' && err.stack) {
      result.errorStack = err.stack;
    }
    if (err.cause) {
      result.cause = String(err.cause);
    }
    return result;
  }
  return { error: String(err) };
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

    for (const [key, value] of Object.entries(obj)) {
      if (value instanceof Error) {
        result[key] = serializeError(value);
      } else if (typeof value === 'object') {
        result[key] = JSON.stringify(value);
      } else {
        result[key] = value;
      }
    }

    return result;
  }

  return { meta: String(meta) };
}

function emit(level: Level, msg: string, meta?: unknown) {
  const line = {
    t: new Date().toISOString(),
    level,
    msg,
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
