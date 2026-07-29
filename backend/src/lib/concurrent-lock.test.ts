/**
 * Tests for Concurrent Generation Lock
 *
 * Test scenarios:
 * 1. Basic lock acquire/release
 * 2. Token mismatch prevents unauthorized unlock
 * 3. Concurrent acquisition fails (waits then times out)
 * 4. Auto-expiry prevents deadlocks
 * 5. Force unlock by admin
 * 6. WithLock helper with exceptions
 * 7. Lock status checks
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ConcurrentLock } from './concurrent-lock.js';
import { connection } from './queue.js';

describe('ConcurrentLock', () => {
  let lock: ConcurrentLock;

  beforeEach(async () => {
    lock = new ConcurrentLock();
    // Clean up any existing locks
    await connection.flushdb();
  });

  afterEach(async () => {
    await connection.flushdb();
  });

  describe('Basic Locking', () => {
    it('should acquire a lock successfully', async () => {
      const token = await lock.acquire('test-resource', 'generation');
      expect(token).toBeTruthy();
      expect(token).toMatch(/^\d+-[a-z0-9]+$/);
    });

    it('should fail to acquire a lock if already held', async () => {
      const token1 = await lock.acquire('test-resource', 'generation', 1000, 60);
      expect(token1).toBeTruthy();

      const token2 = await lock.acquire('test-resource', 'generation', 100, 60);
      expect(token2).toBeNull();
    });

    it('should release a lock successfully', async () => {
      const token = await lock.acquire('test-resource', 'generation');
      expect(token).toBeTruthy();

      const released = await lock.release('test-resource', token!, 'generation');
      expect(released).toBe(true);
    });

    it('should fail to release with wrong token', async () => {
      const token = await lock.acquire('test-resource', 'generation');
      const wrongToken = 'wrong-token-12345';

      const released = await lock.release('test-resource', wrongToken, 'generation');
      expect(released).toBe(false);
    });
  });

  describe('Lock Status', () => {
    it('should detect when resource is locked', async () => {
      const isLocked1 = await lock.isLocked('test-resource', 'generation');
      expect(isLocked1).toBe(false);

      await lock.acquire('test-resource', 'generation');
      const isLocked2 = await lock.isLocked('test-resource', 'generation');
      expect(isLocked2).toBe(true);
    });

    it('should return lock TTL', async () => {
      const token = await lock.acquire('test-resource', 'generation', 5000, 30);
      const ttl = await lock.getLockTTL('test-resource', 'generation');
      expect(ttl).toBeGreaterThan(0);
      expect(ttl).toBeLessThanOrEqual(30);
    });

    it('should return -2 for non-existent lock', async () => {
      const ttl = await lock.getLockTTL('nonexistent', 'generation');
      expect(ttl).toBe(-2);
    });
  });

  describe('Concurrent Access', () => {
    it('should prevent concurrent lock acquisition', async () => {
      const resourceId = 'concurrent-test';

      // First lock succeeds
      const token1 = await lock.acquire(resourceId, 'generation', 5000, 60);
      expect(token1).toBeTruthy();

      // Second lock times out
      const token2 = await lock.acquire(resourceId, 'generation', 200, 60);
      expect(token2).toBeNull();

      // After release, can acquire again
      await lock.release(resourceId, token1!, 'generation');
      const token3 = await lock.acquire(resourceId, 'generation', 5000, 60);
      expect(token3).toBeTruthy();
    });

    it('should handle rapid successive lock attempts', async () => {
      const resourceId = 'rapid-test';
      const promises = [];

      for (let i = 0; i < 5; i++) {
        promises.push(lock.acquire(resourceId, 'generation', 500, 60));
      }

      const results = await Promise.all(promises);
      const successCount = results.filter(t => t !== null).length;
      const failureCount = results.filter(t => t === null).length;

      expect(successCount).toBe(1);
      expect(failureCount).toBe(4);
    });
  });

  describe('Auto-Expiry', () => {
    it('should auto-expire lock after TTL', async () => {
      const resourceId = 'expiry-test';
      const ttl = 2; // 2 seconds

      const token = await lock.acquire(resourceId, 'generation', 5000, ttl);
      expect(token).toBeTruthy();

      // Lock should exist immediately
      const isLocked1 = await lock.isLocked(resourceId, 'generation');
      expect(isLocked1).toBe(true);

      // Wait for expiry
      await new Promise(r => setTimeout(r, (ttl + 1) * 1000));

      // Lock should be gone
      const isLocked2 = await lock.isLocked(resourceId, 'generation');
      expect(isLocked2).toBe(false);

      // Can acquire new lock
      const token2 = await lock.acquire(resourceId, 'generation', 5000, ttl);
      expect(token2).toBeTruthy();
    });
  });

  describe('Force Unlock', () => {
    it('should force unlock by admin', async () => {
      const resourceId = 'force-unlock-test';

      const token = await lock.acquire(resourceId, 'generation');
      expect(token).toBeTruthy();

      const isLocked1 = await lock.isLocked(resourceId, 'generation');
      expect(isLocked1).toBe(true);

      // Force unlock
      const forceResult = await lock.forceUnlock(resourceId, 'generation');
      expect(forceResult).toBe(true);

      const isLocked2 = await lock.isLocked(resourceId, 'generation');
      expect(isLocked2).toBe(false);
    });

    it('should handle force unlock on non-existent lock', async () => {
      const result = await lock.forceUnlock('nonexistent', 'generation');
      expect(result).toBe(false);
    });
  });

  describe('WithLock Helper', () => {
    it('should acquire, execute, and release automatically', async () => {
      const resourceId = 'helper-test';
      let executed = false;

      await lock.withLock(resourceId, async () => {
        executed = true;
        // Verify lock is held during execution
        const isLocked = await lock.isLocked(resourceId, 'generation');
        expect(isLocked).toBe(true);
      }, 'generation');

      expect(executed).toBe(true);

      // Lock should be released after
      const isLocked = await lock.isLocked(resourceId, 'generation');
      expect(isLocked).toBe(false);
    });

    it('should release lock even on error', async () => {
      const resourceId = 'error-test';

      try {
        await lock.withLock(resourceId, async () => {
          throw new Error('Test error');
        }, 'generation');
      } catch (error) {
        expect((error as Error).message).toBe('Test error');
      }

      // Lock should still be released
      const isLocked = await lock.isLocked(resourceId, 'generation');
      expect(isLocked).toBe(false);
    });

    it('should throw if lock cannot be acquired', async () => {
      const resourceId = 'lock-fail-test';

      // Hold lock
      const token = await lock.acquire(resourceId, 'generation', 5000, 60);
      expect(token).toBeTruthy();

      // Try to use withLock
      await expect(
        lock.withLock(resourceId, async () => {
          return 'should not execute';
        }, 'generation', 100),
      ).rejects.toThrow(/Failed to acquire lock/);

      // Clean up
      await lock.release(resourceId, token!, 'generation');
    });

    it('should return function result', async () => {
      const resourceId = 'result-test';

      const result = await lock.withLock(
        resourceId,
        async () => {
          return 'test-result';
        },
        'generation',
      );

      expect(result).toBe('test-result');
    });
  });

  describe('Lock Types', () => {
    it('should maintain separate locks for generation and dispatch', async () => {
      const resourceId = 'type-test';

      const genToken = await lock.acquire(resourceId, 'generation', 5000, 60);
      expect(genToken).toBeTruthy();

      // Should be able to acquire dispatch lock on same resource
      const dispToken = await lock.acquire(resourceId, 'dispatch', 5000, 60);
      expect(dispToken).toBeTruthy();

      // Both should be locked
      const isGenLocked = await lock.isLocked(resourceId, 'generation');
      const isDispLocked = await lock.isLocked(resourceId, 'dispatch');

      expect(isGenLocked).toBe(true);
      expect(isDispLocked).toBe(true);

      // Release one shouldn't affect the other
      await lock.release(resourceId, genToken!, 'generation');

      const isGenLockedAfter = await lock.isLocked(resourceId, 'generation');
      const isDispLockedAfter = await lock.isLocked(resourceId, 'dispatch');

      expect(isGenLockedAfter).toBe(false);
      expect(isDispLockedAfter).toBe(true);
    });
  });

  describe('Cleanup', () => {
    it('should cleanup all locks', async () => {
      await lock.acquire('resource-1', 'generation', 5000, 60);
      await lock.acquire('resource-2', 'generation', 5000, 60);
      await lock.acquire('resource-3', 'dispatch', 5000, 60);

      const cleaned = await lock.cleanupAllLocks('*');
      expect(cleaned).toBe(3);

      // All should be gone
      expect(await lock.isLocked('resource-1', 'generation')).toBe(false);
      expect(await lock.isLocked('resource-2', 'generation')).toBe(false);
      expect(await lock.isLocked('resource-3', 'dispatch')).toBe(false);
    });

    it('should cleanup locks by pattern', async () => {
      await lock.acquire('resource-1', 'generation', 5000, 60);
      await lock.acquire('resource-2', 'generation', 5000, 60);
      await lock.acquire('resource-3', 'dispatch', 5000, 60);

      // Cleanup only generation locks
      const cleaned = await lock.cleanupAllLocks('generation:*');
      expect(cleaned).toBe(2);

      // Generation should be gone, dispatch remains
      expect(await lock.isLocked('resource-1', 'generation')).toBe(false);
      expect(await lock.isLocked('resource-3', 'dispatch')).toBe(true);
    });
  });

  describe('Token Safety', () => {
    it('should generate unique tokens', async () => {
      const tokens = new Set();

      for (let i = 0; i < 100; i++) {
        const token = await lock.acquire(`resource-${i}`, 'generation', 5000, 60);
        if (token) {
          tokens.add(token);
        }
      }

      expect(tokens.size).toBe(100);
    });

    it('should prevent token hijacking', async () => {
      const resourceId = 'hijack-test';

      const token1 = await lock.acquire(resourceId, 'generation', 5000, 60);
      const fakeToken = 'fake-token-string';

      // Fake token shouldn't release the lock
      const released = await lock.release(resourceId, fakeToken, 'generation');
      expect(released).toBe(false);

      // Original token should still work
      const released2 = await lock.release(resourceId, token1!, 'generation');
      expect(released2).toBe(true);
    });
  });
});
