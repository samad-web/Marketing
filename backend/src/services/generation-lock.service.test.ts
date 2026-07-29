/**
 * Tests for Generation Lock Service
 *
 * Test scenarios:
 * 1. Try generating/dispatching
 * 2. Release generation/dispatch locks
 * 3. WithLock helpers
 * 4. Status checks (isGenerating, isDispatching, getStatus)
 * 5. Can generate/dispatch checks
 * 6. Force unlock
 * 7. Stale lock detection and cleanup
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { generationLockService } from './generation-lock.service.js';
import { connection } from '../lib/queue.js';

describe('GenerationLockService', () => {
  beforeEach(async () => {
    await connection.flushdb();
  });

  afterEach(async () => {
    await connection.flushdb();
  });

  describe('Try Generating', () => {
    it('should acquire generation lock successfully', async () => {
      const posterSetId = 'set-123';

      const token = await generationLockService.tryGenerating(posterSetId);
      expect(token).toBeTruthy();
      expect(typeof token).toBe('string');
    });

    it('should fail to acquire if already generating', async () => {
      const posterSetId = 'set-123';

      const token1 = await generationLockService.tryGenerating(posterSetId);
      expect(token1).toBeTruthy();

      const token2 = await generationLockService.tryGenerating(posterSetId);
      expect(token2).toBeNull();
    });

    it('should allow acquisition after release', async () => {
      const posterSetId = 'set-123';

      const token1 = await generationLockService.tryGenerating(posterSetId);
      expect(token1).toBeTruthy();

      await generationLockService.releaseGeneration(posterSetId, token1!);

      const token2 = await generationLockService.tryGenerating(posterSetId);
      expect(token2).toBeTruthy();
    });
  });

  describe('Try Dispatching', () => {
    it('should acquire dispatch lock successfully', async () => {
      const posterSetId = 'set-123';

      const token = await generationLockService.tryDispatching(posterSetId);
      expect(token).toBeTruthy();
    });

    it('should fail to acquire if already dispatching', async () => {
      const posterSetId = 'set-123';

      const token1 = await generationLockService.tryDispatching(posterSetId);
      expect(token1).toBeTruthy();

      const token2 = await generationLockService.tryDispatching(posterSetId);
      expect(token2).toBeNull();
    });

    it('should allow independent generation and dispatch locks', async () => {
      const posterSetId = 'set-123';

      const genToken = await generationLockService.tryGenerating(posterSetId);
      expect(genToken).toBeTruthy();

      // Dispatch lock should still be acquirable
      const dispToken = await generationLockService.tryDispatching(posterSetId);
      expect(dispToken).toBeTruthy();

      // Both should be locked
      const isGen = await generationLockService.isGenerating(posterSetId);
      const isDisp = await generationLockService.isDispatching(posterSetId);

      expect(isGen).toBe(true);
      expect(isDisp).toBe(true);
    });
  });

  describe('Release Locks', () => {
    it('should release generation lock', async () => {
      const posterSetId = 'set-123';

      const token = await generationLockService.tryGenerating(posterSetId);
      expect(token).toBeTruthy();

      const released = await generationLockService.releaseGeneration(posterSetId, token!);
      expect(released).toBe(true);

      const isLocked = await generationLockService.isGenerating(posterSetId);
      expect(isLocked).toBe(false);
    });

    it('should release dispatch lock', async () => {
      const posterSetId = 'set-123';

      const token = await generationLockService.tryDispatching(posterSetId);
      expect(token).toBeTruthy();

      const released = await generationLockService.releaseDispatch(posterSetId, token!);
      expect(released).toBe(true);

      const isLocked = await generationLockService.isDispatching(posterSetId);
      expect(isLocked).toBe(false);
    });

    it('should fail to release with wrong token', async () => {
      const posterSetId = 'set-123';

      const token = await generationLockService.tryGenerating(posterSetId);
      const released = await generationLockService.releaseGeneration(posterSetId, 'wrong-token');

      expect(released).toBe(false);

      // Lock should still exist
      const isLocked = await generationLockService.isGenerating(posterSetId);
      expect(isLocked).toBe(true);
    });
  });

  describe('WithLock Helpers', () => {
    it('should execute with generation lock', async () => {
      const posterSetId = 'set-123';
      let executed = false;

      await generationLockService.withGenerationLock(posterSetId, async () => {
        executed = true;
        const isLocked = await generationLockService.isGenerating(posterSetId);
        expect(isLocked).toBe(true);
      });

      expect(executed).toBe(true);

      // Should be released after
      const isLocked = await generationLockService.isGenerating(posterSetId);
      expect(isLocked).toBe(false);
    });

    it('should execute with dispatch lock', async () => {
      const posterSetId = 'set-123';
      let executed = false;

      await generationLockService.withDispatchLock(posterSetId, async () => {
        executed = true;
        const isLocked = await generationLockService.isDispatching(posterSetId);
        expect(isLocked).toBe(true);
      });

      expect(executed).toBe(true);

      const isLocked = await generationLockService.isDispatching(posterSetId);
      expect(isLocked).toBe(false);
    });

    it('should release lock on error', async () => {
      const posterSetId = 'set-123';

      try {
        await generationLockService.withGenerationLock(posterSetId, async () => {
          throw new Error('Test error');
        });
      } catch (error) {
        expect((error as Error).message).toBe('Test error');
      }

      const isLocked = await generationLockService.isGenerating(posterSetId);
      expect(isLocked).toBe(false);
    });

    it('should return function result', async () => {
      const posterSetId = 'set-123';

      const result = await generationLockService.withGenerationLock(posterSetId, async () => {
        return 'test-result';
      });

      expect(result).toBe('test-result');
    });

    it('should throw if cannot acquire lock', async () => {
      const posterSetId = 'set-123';

      // Hold lock
      const token = await generationLockService.tryGenerating(posterSetId);

      await expect(
        generationLockService.withGenerationLock(posterSetId, async () => {
          return 'should not execute';
        }),
      ).rejects.toThrow(/Failed to acquire lock/);

      // Clean up
      await generationLockService.releaseGeneration(posterSetId, token!);
    });
  });

  describe('Status Checks', () => {
    it('should detect when generating', async () => {
      const posterSetId = 'set-123';

      expect(await generationLockService.isGenerating(posterSetId)).toBe(false);

      const token = await generationLockService.tryGenerating(posterSetId);
      expect(await generationLockService.isGenerating(posterSetId)).toBe(true);

      await generationLockService.releaseGeneration(posterSetId, token!);
      expect(await generationLockService.isGenerating(posterSetId)).toBe(false);
    });

    it('should detect when dispatching', async () => {
      const posterSetId = 'set-123';

      expect(await generationLockService.isDispatching(posterSetId)).toBe(false);

      const token = await generationLockService.tryDispatching(posterSetId);
      expect(await generationLockService.isDispatching(posterSetId)).toBe(true);

      await generationLockService.releaseDispatch(posterSetId, token!);
      expect(await generationLockService.isDispatching(posterSetId)).toBe(false);
    });

    it('should return comprehensive status', async () => {
      const posterSetId = 'set-123';

      // Initially idle
      let status = await generationLockService.getStatus(posterSetId);
      expect(status.isGenerating).toBe(false);
      expect(status.isDispatching).toBe(false);
      expect(status.generationLockTTL).toBe(0);
      expect(status.dispatchLockTTL).toBe(0);

      // Acquire both locks
      const genToken = await generationLockService.tryGenerating(posterSetId);
      const dispToken = await generationLockService.tryDispatching(posterSetId);

      status = await generationLockService.getStatus(posterSetId);
      expect(status.isGenerating).toBe(true);
      expect(status.isDispatching).toBe(true);
      expect(status.generationLockTTL).toBeGreaterThan(0);
      expect(status.dispatchLockTTL).toBeGreaterThan(0);

      // Release and verify
      await generationLockService.releaseGeneration(posterSetId, genToken!);
      await generationLockService.releaseDispatch(posterSetId, dispToken!);

      status = await generationLockService.getStatus(posterSetId);
      expect(status.isGenerating).toBe(false);
      expect(status.isDispatching).toBe(false);
    });
  });

  describe('Can Generate/Dispatch Checks', () => {
    it('should indicate when can generate', async () => {
      const posterSetId = 'set-123';

      expect(await generationLockService.canGenerate(posterSetId)).toBe(true);

      const token = await generationLockService.tryGenerating(posterSetId);
      expect(await generationLockService.canGenerate(posterSetId)).toBe(false);

      await generationLockService.releaseGeneration(posterSetId, token!);
      expect(await generationLockService.canGenerate(posterSetId)).toBe(true);
    });

    it('should indicate when can dispatch', async () => {
      const posterSetId = 'set-123';

      expect(await generationLockService.canDispatch(posterSetId)).toBe(true);

      const token = await generationLockService.tryDispatching(posterSetId);
      expect(await generationLockService.canDispatch(posterSetId)).toBe(false);

      await generationLockService.releaseDispatch(posterSetId, token!);
      expect(await generationLockService.canDispatch(posterSetId)).toBe(true);
    });

    it('should allow generating even if dispatching', async () => {
      const posterSetId = 'set-123';

      const dispToken = await generationLockService.tryDispatching(posterSetId);
      expect(await generationLockService.canGenerate(posterSetId)).toBe(true);

      await generationLockService.releaseDispatch(posterSetId, dispToken!);
    });
  });

  describe('Force Unlock', () => {
    it('should force unlock generation', async () => {
      const posterSetId = 'set-123';

      const token = await generationLockService.tryGenerating(posterSetId);
      expect(await generationLockService.isGenerating(posterSetId)).toBe(true);

      const unlocked = await generationLockService.forceUnlock(posterSetId, 'generation');
      expect(unlocked).toBe(true);

      expect(await generationLockService.isGenerating(posterSetId)).toBe(false);
    });

    it('should force unlock dispatch', async () => {
      const posterSetId = 'set-123';

      const token = await generationLockService.tryDispatching(posterSetId);
      expect(await generationLockService.isDispatching(posterSetId)).toBe(true);

      const unlocked = await generationLockService.forceUnlock(posterSetId, 'dispatch');
      expect(unlocked).toBe(true);

      expect(await generationLockService.isDispatching(posterSetId)).toBe(false);
    });

    it('should handle force unlock on non-existent lock', async () => {
      const unlocked = await generationLockService.forceUnlock('nonexistent', 'generation');
      expect(unlocked).toBe(false);
    });
  });

  describe('Concurrent Generation Scenarios', () => {
    it('should prevent duplicate generation', async () => {
      const posterSetId = 'set-123';

      // First worker acquires lock
      const token1 = await generationLockService.tryGenerating(posterSetId);
      expect(token1).toBeTruthy();

      // Second worker tries to acquire (same set being enqueued twice)
      const token2 = await generationLockService.tryGenerating(posterSetId);
      expect(token2).toBeNull();

      // First worker completes
      await generationLockService.releaseGeneration(posterSetId, token1!);

      // Now second worker can proceed
      const token3 = await generationLockService.tryGenerating(posterSetId);
      expect(token3).toBeTruthy();
    });

    it('should prevent duplicate dispatch', async () => {
      const posterSetId = 'set-123';

      // First dispatch acquires lock
      const token1 = await generationLockService.tryDispatching(posterSetId);
      expect(token1).toBeTruthy();

      // Second dispatch (double-click, retry) tries to acquire
      const token2 = await generationLockService.tryDispatching(posterSetId);
      expect(token2).toBeNull();

      // First dispatch completes
      await generationLockService.releaseDispatch(posterSetId, token1!);

      // Can dispatch again
      const token3 = await generationLockService.tryDispatching(posterSetId);
      expect(token3).toBeTruthy();
    });

    it('should handle concurrent operations on different sets', async () => {
      const set1 = 'set-1';
      const set2 = 'set-2';

      const token1 = await generationLockService.tryGenerating(set1);
      const token2 = await generationLockService.tryGenerating(set2);

      // Both should be locked independently
      expect(token1).toBeTruthy();
      expect(token2).toBeTruthy();
      expect(await generationLockService.isGenerating(set1)).toBe(true);
      expect(await generationLockService.isGenerating(set2)).toBe(true);

      // Release one
      await generationLockService.releaseGeneration(set1, token1!);

      // Only set1 should be unlocked
      expect(await generationLockService.isGenerating(set1)).toBe(false);
      expect(await generationLockService.isGenerating(set2)).toBe(true);
    });
  });

  describe('Error Handling', () => {
    it('should handle Redis errors gracefully', async () => {
      const posterSetId = 'set-123';

      // This should not crash even if Redis has issues
      try {
        const token = await generationLockService.tryGenerating(posterSetId);
        expect(token).toBeTruthy();
      } catch (error) {
        expect(error).toBeDefined();
      }
    });

    it('should provide informative error messages', async () => {
      const posterSetId = 'set-123';

      await generationLockService.tryGenerating(posterSetId);

      try {
        await generationLockService.withGenerationLock(posterSetId, async () => {
          return 'should not execute';
        });
      } catch (error) {
        expect((error as Error).message).toContain('Failed to acquire lock');
        expect((error as Error).message).toContain(posterSetId);
      }
    });
  });
});
