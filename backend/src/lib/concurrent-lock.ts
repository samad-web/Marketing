/**
 * Concurrent Generation Lock — Redis-based distributed lock
 * Prevents same PosterSet from being generated/dispatched concurrently
 *
 * Architecture:
 * - Lock: SET posterSet:{id}:lock {token} NX EX {ttl}
 * - Unique token per lock attempt for safety
 * - Auto-expiry to prevent deadlocks
 * - Safe unlock via token comparison
 */

import { connection } from './queue.js';
import { logger } from './logger.js';

export class ConcurrentLock {
  private readonly lockPrefix = 'lock:';
  private readonly defaultTTL = 300; // 5 minutes
  private readonly acquireTimeout = 5000; // Max time to wait for lock
  private readonly retryInterval = 50; // ms between retry attempts

  /**
   * Generate unique token for this lock attempt
   */
  private generateToken(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(7)}`;
  }

  /**
   * Build lock key for a resource
   */
  private lockKey(resourceId: string, type: 'generation' | 'dispatch' = 'generation'): string {
    return `${this.lockPrefix}${type}:${resourceId}`;
  }

  /**
   * Acquire a lock with timeout and retries
   * Returns token if successful, null if timeout
   */
  async acquire(
    resourceId: string,
    type: 'generation' | 'dispatch' = 'generation',
    timeoutMs: number = this.acquireTimeout,
    ttlSeconds: number = this.defaultTTL,
  ): Promise<string | null> {
    const token = this.generateToken();
    const key = this.lockKey(resourceId, type);
    const startTime = Date.now();

    while (Date.now() - startTime < timeoutMs) {
      try {
        // Try to set lock (only if key doesn't exist)
        const result = await connection.set(
          key,
          token,
          'EX', // Expire after TTL
          ttlSeconds,
          'NX', // Only set if not exists
        );

        if (result === 'OK') {
          logger.debug(`Lock acquired`, { resourceId, type, token });
          return token;
        }

        // Lock exists, wait and retry
        await new Promise(r => setTimeout(r, this.retryInterval));
      } catch (error) {
        logger.error(`Lock acquisition error`, { resourceId, type, error });
        throw error;
      }
    }

    logger.warn(`Lock acquisition timeout`, { resourceId, type, timeoutMs });
    return null;
  }

  /**
   * Release a lock (only if token matches — prevents other processes from releasing)
   */
  async release(
    resourceId: string,
    token: string,
    type: 'generation' | 'dispatch' = 'generation',
  ): Promise<boolean> {
    const key = this.lockKey(resourceId, type);

    try {
      // Use Lua script to safely compare and delete
      const result = await connection.eval(
        `
        if redis.call("get", KEYS[1]) == ARGV[1] then
          return redis.call("del", KEYS[1])
        else
          return 0
        end
        `,
        1, // number of keys
        key,
        token,
      );

      if (result === 1) {
        logger.debug(`Lock released`, { resourceId, type, token });
        return true;
      }

      logger.warn(`Lock release failed (token mismatch)`, { resourceId, type });
      return false;
    } catch (error) {
      logger.error(`Lock release error`, { resourceId, type, error });
      throw error;
    }
  }

  /**
   * Force unlock (admin only — use carefully)
   */
  async forceUnlock(
    resourceId: string,
    type: 'generation' | 'dispatch' = 'generation',
  ): Promise<boolean> {
    const key = this.lockKey(resourceId, type);

    try {
      const result = await connection.del(key);
      logger.warn(`Lock force-unlocked`, { resourceId, type });
      return result === 1;
    } catch (error) {
      logger.error(`Force unlock error`, { resourceId, type, error });
      throw error;
    }
  }

  /**
   * Check if resource is locked
   */
  async isLocked(
    resourceId: string,
    type: 'generation' | 'dispatch' = 'generation',
  ): Promise<boolean> {
    const key = this.lockKey(resourceId, type);

    try {
      const result = await connection.exists(key);
      return result === 1;
    } catch (error) {
      logger.error(`Lock status check error`, { resourceId, type, error });
      throw error;
    }
  }

  /**
   * Get remaining TTL on a lock (for debugging)
   */
  async getLockTTL(
    resourceId: string,
    type: 'generation' | 'dispatch' = 'generation',
  ): Promise<number> {
    const key = this.lockKey(resourceId, type);

    try {
      const ttl = await connection.ttl(key);
      return ttl;
    } catch (error) {
      logger.error(`Lock TTL check error`, { resourceId, type, error });
      throw error;
    }
  }

  /**
   * Execute a function with automatic lock acquisition and release
   */
  async withLock<T>(
    resourceId: string,
    fn: () => Promise<T>,
    type: 'generation' | 'dispatch' = 'generation',
    timeoutMs?: number,
  ): Promise<T> {
    const token = await this.acquire(resourceId, type, timeoutMs);

    if (!token) {
      throw new Error(
        `Failed to acquire lock for ${type} ${resourceId} within ${timeoutMs}ms`,
      );
    }

    try {
      logger.debug(`Executing with lock`, { resourceId, type, token });
      return await fn();
    } finally {
      await this.release(resourceId, token, type);
    }
  }

  /**
   * Cleanup all locks (admin utility)
   */
  async cleanupAllLocks(pattern: string = '*'): Promise<number> {
    try {
      const keys = await connection.keys(`${this.lockPrefix}${pattern}`);
      if (keys.length === 0) return 0;

      const result = await connection.del(...keys);
      logger.warn(`Cleaned up ${result} locks`);
      return result;
    } catch (error) {
      logger.error(`Cleanup error`, { error });
      throw error;
    }
  }
}

export const concurrentLock = new ConcurrentLock();
