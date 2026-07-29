/**
 * Integration Tests — Concurrent Generation Race Condition Prevention
 *
 * Realistic scenarios:
 * 1. Same posterSet enqueued twice (double-click)
 * 2. Retry logic re-enqueues same set
 * 3. Multiple workers processing same set
 * 4. Partial failure recovery
 * 5. Webhook redelivery causing duplicate dispatch
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { generationLockService } from './generation-lock.service.js';
import { connection } from '../lib/queue.js';

describe('Concurrent Generation Integration', () => {
  beforeEach(async () => {
    await connection.flushdb();
  });

  afterEach(async () => {
    await connection.flushdb();
  });

  describe('Race Condition: Double-Click Generation', () => {
    it('should prevent duplicate generation from double-click', async () => {
      const posterSetId = 'set-double-click';

      // Simulate: User clicks "Generate" twice rapidly
      const job1Request = generationLockService.tryGenerating(posterSetId);
      const job2Request = generationLockService.tryGenerating(posterSetId);

      const [token1, token2] = await Promise.all([job1Request, job2Request]);

      expect(token1).toBeTruthy();
      expect(token2).toBeNull(); // Second request fails to acquire lock

      // Job 1 proceeds, Job 2 is either skipped or retried
      await generationLockService.releaseGeneration(posterSetId, token1!);
    });
  });

  describe('Race Condition: Double-Click Dispatch', () => {
    it('should prevent duplicate dispatch from double-click', async () => {
      const posterSetId = 'set-dispatch-double-click';

      // Simulate: User clicks "Send Now" twice rapidly
      const dispatch1 = generationLockService.tryDispatching(posterSetId);
      const dispatch2 = generationLockService.tryDispatching(posterSetId);

      const [token1, token2] = await Promise.all([dispatch1, dispatch2]);

      expect(token1).toBeTruthy();
      expect(token2).toBeNull(); // Second request fails

      // Only one dispatch proceeds
      await generationLockService.releaseDispatch(posterSetId, token1!);
    });
  });

  describe('Race Condition: Webhook Redelivery', () => {
    it('should prevent duplicate dispatch from webhook redelivery', async () => {
      const posterSetId = 'set-webhook-redelivery';

      // Simulate: Webhook arrives, dispatch starts
      const token1 = await generationLockService.tryDispatching(posterSetId);
      expect(token1).toBeTruthy();

      // Simulate: Webhook redelivered before release
      const token2 = await generationLockService.tryDispatching(posterSetId);
      expect(token2).toBeNull();

      // First dispatch completes
      await generationLockService.releaseDispatch(posterSetId, token1!);

      // Retry can proceed (if implemented)
      const token3 = await generationLockService.tryDispatching(posterSetId);
      expect(token3).toBeTruthy();

      await generationLockService.releaseDispatch(posterSetId, token3!);
    });
  });

  describe('Race Condition: Bulk Generation on Same Set', () => {
    it('should serialize generation of same set in bulk operation', async () => {
      const posterSetId = 'set-bulk-gen';
      const formatIds = ['format-1', 'format-2', 'format-3'];

      // Simulate: Bulk generation job tries to generate all formats for same set
      // Worker 1 starts
      const token1 = await generationLockService.tryGenerating(posterSetId);
      expect(token1).toBeTruthy();

      // Worker 2 tries to start on same set (shouldn't happen with lock, but prevent anyway)
      const token2 = await generationLockService.tryGenerating(posterSetId);
      expect(token2).toBeNull();

      // Worker 1 completes all formats
      await generationLockService.releaseGeneration(posterSetId, token1!);
    });
  });

  describe('Race Condition: Retry Logic', () => {
    it('should prevent duplicate retry if generation fails', async () => {
      const posterSetId = 'set-retry-fail';

      // First attempt
      const token1 = await generationLockService.tryGenerating(posterSetId);
      expect(token1).toBeTruthy();

      // Simulate failure (don't release, let TTL handle it)
      // In real code, would await generationLockService.releaseGeneration(...);

      // Immediate retry (within TTL) should fail
      const token2 = await generationLockService.tryGenerating(posterSetId);
      expect(token2).toBeNull();

      // After TTL expires, retry succeeds
      // (In test, we force unlock instead of waiting)
      await generationLockService.forceUnlock(posterSetId, 'generation');
      const token3 = await generationLockService.tryGenerating(posterSetId);
      expect(token3).toBeTruthy();

      await generationLockService.releaseGeneration(posterSetId, token3!);
    });
  });

  describe('Complex Scenario: Generation then Dispatch', () => {
    it('should allow separate generation and dispatch locks', async () => {
      const posterSetId = 'set-gen-then-dispatch';

      // Step 1: Generate
      const genToken = await generationLockService.tryGenerating(posterSetId);
      expect(genToken).toBeTruthy();

      // Can't generate again
      const genToken2 = await generationLockService.tryGenerating(posterSetId);
      expect(genToken2).toBeNull();

      // But can dispatch (separate lock)
      const dispToken = await generationLockService.tryDispatching(posterSetId);
      expect(dispToken).toBeTruthy();

      // Complete generation
      await generationLockService.releaseGeneration(posterSetId, genToken!);

      // Both are now locked (only dispatch)
      const status1 = await generationLockService.getStatus(posterSetId);
      expect(status1.isGenerating).toBe(false);
      expect(status1.isDispatching).toBe(true);

      // Complete dispatch
      await generationLockService.releaseDispatch(posterSetId, dispToken!);

      // Completely idle
      const status2 = await generationLockService.getStatus(posterSetId);
      expect(status2.isGenerating).toBe(false);
      expect(status2.isDispatching).toBe(false);
    });
  });

  describe('Concurrent Multiple Sets', () => {
    it('should allow concurrent generation of different sets', async () => {
      const set1 = 'set-concurrent-1';
      const set2 = 'set-concurrent-2';
      const set3 = 'set-concurrent-3';

      // All should acquire locks independently
      const tokens = await Promise.all([
        generationLockService.tryGenerating(set1),
        generationLockService.tryGenerating(set2),
        generationLockService.tryGenerating(set3),
      ]);

      expect(tokens[0]).toBeTruthy();
      expect(tokens[1]).toBeTruthy();
      expect(tokens[2]).toBeTruthy();

      // All should be locked
      const status1 = await generationLockService.isGenerating(set1);
      const status2 = await generationLockService.isGenerating(set2);
      const status3 = await generationLockService.isGenerating(set3);

      expect(status1).toBe(true);
      expect(status2).toBe(true);
      expect(status3).toBe(true);

      // Release all
      await Promise.all([
        generationLockService.releaseGeneration(set1, tokens[0]!),
        generationLockService.releaseGeneration(set2, tokens[1]!),
        generationLockService.releaseGeneration(set3, tokens[2]!),
      ]);

      // All should be unlocked
      expect(await generationLockService.isGenerating(set1)).toBe(false);
      expect(await generationLockService.isGenerating(set2)).toBe(false);
      expect(await generationLockService.isGenerating(set3)).toBe(false);
    });
  });

  describe('WithLock Pattern for Workers', () => {
    it('should safely execute generation with automatic lock', async () => {
      const posterSetId = 'set-worker-pattern';
      let generationExecuted = false;

      // Simulate: Worker processing job
      await generationLockService.withGenerationLock(posterSetId, async () => {
        // During execution, lock should be held
        const isLocked = await generationLockService.isGenerating(posterSetId);
        expect(isLocked).toBe(true);

        // Simulate work
        generationExecuted = true;
        await new Promise(r => setTimeout(r, 10));
      });

      expect(generationExecuted).toBe(true);

      // After completion, lock should be released
      const isLocked = await generationLockService.isGenerating(posterSetId);
      expect(isLocked).toBe(false);
    });

    it('should release lock even on error', async () => {
      const posterSetId = 'set-worker-error';

      try {
        await generationLockService.withGenerationLock(posterSetId, async () => {
          throw new Error('Generation failed');
        });
      } catch (error) {
        expect((error as Error).message).toBe('Generation failed');
      }

      // Lock should still be released
      const isLocked = await generationLockService.isGenerating(posterSetId);
      expect(isLocked).toBe(false);
    });
  });

  describe('Queue Backpressure Simulation', () => {
    it('should handle rapid enqueue attempts with lock timeout', async () => {
      const posterSetId = 'set-backpressure';

      // Simulate rapid enqueue requests
      const attempts = Array.from({ length: 10 }, (_, i) => i);
      const results = await Promise.all(
        attempts.map(() =>
          generationLockService
            .tryGenerating(posterSetId)
            .catch(() => null), // Timeout becomes null
        ),
      );

      // Only one should succeed, others timeout
      const successes = results.filter(r => r !== null);
      expect(successes.length).toBe(1);

      // Release the lock
      if (successes[0]) {
        await generationLockService.releaseGeneration(posterSetId, successes[0]);
      }
    });
  });

  describe('Lock Cleanup and Health', () => {
    it('should report locks in various states', async () => {
      const sets = ['set-gen', 'set-disp', 'set-both'];

      // Generate lock on set-gen
      const genToken = await generationLockService.tryGenerating(sets[0]);

      // Dispatch lock on set-disp
      const dispToken = await generationLockService.tryDispatching(sets[1]);

      // Both locks on set-both
      const bothGen = await generationLockService.tryGenerating(sets[2]);
      const bothDisp = await generationLockService.tryDispatching(sets[2]);

      // Check statuses
      const status0 = await generationLockService.getStatus(sets[0]);
      expect(status0.isGenerating).toBe(true);
      expect(status0.isDispatching).toBe(false);

      const status1 = await generationLockService.getStatus(sets[1]);
      expect(status1.isGenerating).toBe(false);
      expect(status1.isDispatching).toBe(true);

      const status2 = await generationLockService.getStatus(sets[2]);
      expect(status2.isGenerating).toBe(true);
      expect(status2.isDispatching).toBe(true);

      // Cleanup
      await Promise.all([
        generationLockService.releaseGeneration(sets[0], genToken!),
        generationLockService.releaseDispatch(sets[1], dispToken!),
        generationLockService.releaseGeneration(sets[2], bothGen!),
        generationLockService.releaseDispatch(sets[2], bothDisp!),
      ]);
    });
  });

  describe('Security: Token Hijacking Prevention', () => {
    it('should prevent releasing lock with wrong token', async () => {
      const posterSetId = 'set-security';

      const token = await generationLockService.tryGenerating(posterSetId);
      expect(token).toBeTruthy();

      // Try to release with wrong token (e.g., attacker or bug)
      const wrongReleased = await generationLockService.releaseGeneration(posterSetId, 'wrong-token');
      expect(wrongReleased).toBe(false);

      // Lock should still exist
      const isLocked = await generationLockService.isGenerating(posterSetId);
      expect(isLocked).toBe(true);

      // Correct token should work
      const correctReleased = await generationLockService.releaseGeneration(posterSetId, token!);
      expect(correctReleased).toBe(true);

      const isLockedAfter = await generationLockService.isGenerating(posterSetId);
      expect(isLockedAfter).toBe(false);
    });
  });
});
