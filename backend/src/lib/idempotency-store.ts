import { redis } from './redis.js';
import { logger } from './logger.js';

const IDEMPOTENCY_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days

/**
 * Check if an operation has already been processed (idempotency check).
 * Returns true if key exists, false otherwise.
 */
export async function isDuplicate(key: string): Promise<boolean> {
  try {
    const exists = await redis.exists(key);
    return exists === 1;
  } catch (err) {
    logger.error('Idempotency check failed', { key, err: String(err) });
    throw err;
  }
}

/**
 * Mark an operation as processed (idempotent).
 * Stores the key in Redis with a 30-day TTL.
 */
export async function markProcessed(key: string, value: string = 'processed'): Promise<boolean> {
  try {
    const result = await redis.set(
      key,
      value,
      'EX',
      IDEMPOTENCY_TTL_SECONDS,
      'NX' // Only set if doesn't exist
    );
    if (result === 'OK') {
      logger.debug('Operation marked as processed', { key });
      return true;
    }
    logger.debug('Operation already processed', { key });
    return false;
  } catch (err) {
    logger.error('Failed to mark operation as processed', { key, err: String(err) });
    throw err;
  }
}

/**
 * Remove an idempotency key (e.g., after a failed send to allow retry).
 */
export async function removeKey(key: string): Promise<boolean> {
  try {
    const deleted = await redis.del(key);
    if (deleted === 1) {
      logger.debug('Idempotency key removed', { key });
      return true;
    }
    logger.debug('Idempotency key not found', { key });
    return false;
  } catch (err) {
    logger.error('Failed to remove idempotency key', { key, err: String(err) });
    throw err;
  }
}

/**
 * Build an idempotency key for a dispatch operation.
 * Format: idmp:dispatch:{posterId}:{recipientId}:{occurrenceTs}
 */
export function buildDispatchIdempotencyKey(
  posterId: string,
  recipientId: string,
  occurrenceTs: number
): string {
  return `idmp:dispatch:${posterId}:${recipientId}:${occurrenceTs}`;
}
