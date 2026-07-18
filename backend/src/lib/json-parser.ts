import { logger } from './logger.js';

export function safeJsonParse<T = unknown>(
  json: string | null | undefined,
  fallback: T,
  fieldName: string = 'field',
): T {
  if (!json) return fallback;

  try {
    const parsed = JSON.parse(json);
    return parsed as T;
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    logger.error('JSON parse error', {
      fieldName,
      error: errorMsg,
      json: json.slice(0, 200),
    });
    return fallback;
  }
}

export function safeJsonStringify(
  obj: unknown,
  fieldName: string = 'field',
  fallback: string = '{}',
): string {
  try {
    return JSON.stringify(obj);
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    logger.error('JSON stringify error', {
      fieldName,
      error: errorMsg,
    });
    return fallback;
  }
}
