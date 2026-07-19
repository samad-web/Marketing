import { redis } from './redis.js';
import { logger } from './logger.js';

export interface DistributedLockOptions {
  ttlSeconds?: number;
  maxRetries?: number;
  retryDelayMs?: number;
}

const DEFAULT_TTL = 3600; // 1 hour
const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_RETRY_DELAY = 100;

/**
 * Acquire a distributed lock using Redis.
 * Returns a token if lock acquired, null if failed after retries.
 */
export async function acquireLock(
  key: string,
  options: DistributedLockOptions = {},
): Promise<string | null> {
  const ttl = options.ttlSeconds ?? DEFAULT_TTL;
  const maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
  const retryDelay = options.retryDelayMs ?? DEFAULT_RETRY_DELAY;

  const token = `${Date.now()}-${Math.random()}`;
  const lockKey = `lock:${key}`;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      // SET NX EX: only set if key doesn't exist, with expiry
      const result = await redis.set(
        lockKey,
        token,
        'EX',
        ttl,
        'NX'
      );

      if (result === 'OK') {
        logger.debug('Lock acquired', { key, attempt });
        return token;
      }

      if (attempt < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, retryDelay));
      }
    } catch (err) {
      logger.error('Lock acquisition failed', {
        key,
        attempt,
        err: String(err),
      });
      if (attempt === maxRetries) {
        throw err;
      }
    }
  }

  logger.warn('Could not acquire lock', { key, maxRetries });
  return null;
}

/**
 * Release a distributed lock.
 * Only releases if the token matches (prevents releasing someone else's lock).
 */
export async function releaseLock(key: string, token: string): Promise<boolean> {
  const lockKey = `lock:${key}`;

  try {
    // Use Lua script to ensure atomic check-and-delete
    const result = await redis.eval(
      `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("del", KEYS[1])
      else
        return 0
      end
      `,
      1,
      lockKey,
      token
    );

    if (result === 1) {
      logger.debug('Lock released', { key });
      return true;
    }

    logger.warn('Lock token mismatch (lock expired or taken by another process)', { key });
    return false;
  } catch (err) {
    logger.error('Lock release failed', {
      key,
      err: String(err),
    });
    throw err;
  }
}

/**
 * Execute a function while holding a lock.
 * Automatically acquires and releases the lock.
 */
export async function withLock<T>(
  key: string,
  fn: () => Promise<T>,
  options: DistributedLockOptions = {},
): Promise<T> {
  const token = await acquireLock(key, options);
  if (!token) {
    throw new Error(`Could not acquire lock for "${key}"`);
  }

  try {
    return await fn();
  } finally {
    await releaseLock(key, token).catch(err => {
      logger.error('Failed to release lock', { key, err: String(err) });
    });
  }
}

/**
 * Check if a lock is currently held (non-blocking).
 * Returns true if lock exists, false otherwise.
 */
export async function isLockHeld(key: string): Promise<boolean> {
  const lockKey = `lock:${key}`;
  try {
    const exists = await redis.exists(lockKey);
    return exists === 1;
  } catch (err) {
    logger.error('Lock check failed', { key, err: String(err) });
    return false;
  }
}

/**
 * Attempt to acquire a lock without retries (non-blocking).
 * Returns token if successful, null if lock already held.
 */
export async function tryAcquireLock(key: string, ttlSeconds = 1800): Promise<string | null> {
  const token = `${Date.now()}-${Math.random()}`;
  const lockKey = `lock:${key}`;

  try {
    const result = await redis.set(lockKey, token, 'EX', ttlSeconds, 'NX');
    if (result === 'OK') {
      logger.info('Generation lock acquired', { key, ttlSeconds });
      return token;
    }
    logger.info('Generation already running', { key });
    return null;
  } catch (err) {
    logger.error('Lock acquisition failed', { key, err: String(err) });
    throw err;
  }
}
