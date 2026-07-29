/**
 * Generation Lock Service — High-level lock management for posterSets
 *
 * Prevents:
 * - Concurrent generation of same PosterSet
 * - Race conditions from duplicate enqueuing
 * - Multiple workers processing same set simultaneously
 *
 * Usage:
 *   const locked = await generationLockService.tryGenerating(posterSetId);
 *   if (!locked) throw new Error('Set is already being generated');
 *   try { ... generate ... } finally { await generationLockService.release(posterSetId); }
 */

import { concurrentLock } from '../lib/concurrent-lock.js';
import { logger } from '../lib/logger.js';
import { posterSetRepo } from '../repositories/index.js';

export class GenerationLockService {
  private readonly generationLockTTL = 600; // 10 minutes for generation
  private readonly dispatchLockTTL = 300; // 5 minutes for dispatch
  private readonly lockTimeout = 5000; // 5 seconds to acquire lock

  /**
   * Try to acquire generation lock for a posterSet
   * Returns token if successful, null if already locked
   */
  async tryGenerating(posterSetId: string): Promise<string | null> {
    try {
      const token = await concurrentLock.acquire(
        posterSetId,
        'generation',
        this.lockTimeout,
        this.generationLockTTL,
      );

      if (token) {
        logger.info('Generation lock acquired', { posterSetId, token });
        return token;
      }

      logger.warn('Generation lock timeout/failed', { posterSetId });
      return null;
    } catch (error) {
      logger.error('Generation lock error', { posterSetId, error });
      throw error;
    }
  }

  /**
   * Try to acquire dispatch lock for a posterSet
   * Returns token if successful, null if already locked
   */
  async tryDispatching(posterSetId: string): Promise<string | null> {
    try {
      const token = await concurrentLock.acquire(
        posterSetId,
        'dispatch',
        this.lockTimeout,
        this.dispatchLockTTL,
      );

      if (token) {
        logger.info('Dispatch lock acquired', { posterSetId, token });
        return token;
      }

      logger.warn('Dispatch lock timeout/failed', { posterSetId });
      return null;
    } catch (error) {
      logger.error('Dispatch lock error', { posterSetId, error });
      throw error;
    }
  }

  /**
   * Release a generation lock
   */
  async releaseGeneration(posterSetId: string, token: string): Promise<boolean> {
    try {
      const success = await concurrentLock.release(posterSetId, token, 'generation');
      if (success) {
        logger.debug('Generation lock released', { posterSetId });
      }
      return success;
    } catch (error) {
      logger.error('Release generation lock error', { posterSetId, error });
      throw error;
    }
  }

  /**
   * Release a dispatch lock
   */
  async releaseDispatch(posterSetId: string, token: string): Promise<boolean> {
    try {
      const success = await concurrentLock.release(posterSetId, token, 'dispatch');
      if (success) {
        logger.debug('Dispatch lock released', { posterSetId });
      }
      return success;
    } catch (error) {
      logger.error('Release dispatch lock error', { posterSetId, error });
      throw error;
    }
  }

  /**
   * Execute generation with automatic lock management
   */
  async withGenerationLock<T>(
    posterSetId: string,
    fn: () => Promise<T>,
  ): Promise<T> {
    return concurrentLock.withLock(
      posterSetId,
      fn,
      'generation',
      this.lockTimeout,
    );
  }

  /**
   * Execute dispatch with automatic lock management
   */
  async withDispatchLock<T>(
    posterSetId: string,
    fn: () => Promise<T>,
  ): Promise<T> {
    return concurrentLock.withLock(
      posterSetId,
      fn,
      'dispatch',
      this.lockTimeout,
    );
  }

  /**
   * Check if a posterSet is currently being generated
   */
  async isGenerating(posterSetId: string): Promise<boolean> {
    try {
      return await concurrentLock.isLocked(posterSetId, 'generation');
    } catch (error) {
      logger.error('Check generation lock error', { posterSetId, error });
      throw error;
    }
  }

  /**
   * Check if a posterSet is currently being dispatched
   */
  async isDispatching(posterSetId: string): Promise<boolean> {
    try {
      return await concurrentLock.isLocked(posterSetId, 'dispatch');
    } catch (error) {
      logger.error('Check dispatch lock error', { posterSetId, error });
      throw error;
    }
  }

  /**
   * Get status of a posterSet (generating, dispatching, or idle)
   */
  async getStatus(
    posterSetId: string,
  ): Promise<{
    isGenerating: boolean;
    isDispatching: boolean;
    generationLockTTL: number;
    dispatchLockTTL: number;
  }> {
    try {
      const [isGenerating, isDispatching, genTTL, dispTTL] = await Promise.all([
        concurrentLock.isLocked(posterSetId, 'generation'),
        concurrentLock.isLocked(posterSetId, 'dispatch'),
        concurrentLock.getLockTTL(posterSetId, 'generation'),
        concurrentLock.getLockTTL(posterSetId, 'dispatch'),
      ]);

      return {
        isGenerating,
        isDispatching,
        generationLockTTL: isGenerating ? genTTL : 0,
        dispatchLockTTL: isDispatching ? dispTTL : 0,
      };
    } catch (error) {
      logger.error('Get status error', { posterSetId, error });
      throw error;
    }
  }

  /**
   * Check if a posterSet is available for generation (not locked)
   */
  async canGenerate(posterSetId: string): Promise<boolean> {
    try {
      const isGenerating = await concurrentLock.isLocked(posterSetId, 'generation');
      return !isGenerating;
    } catch (error) {
      logger.error('Can generate check error', { posterSetId, error });
      throw error;
    }
  }

  /**
   * Check if a posterSet is available for dispatch (not locked)
   */
  async canDispatch(posterSetId: string): Promise<boolean> {
    try {
      const isDispatching = await concurrentLock.isLocked(posterSetId, 'dispatch');
      return !isDispatching;
    } catch (error) {
      logger.error('Can dispatch check error', { posterSetId, error });
      throw error;
    }
  }

  /**
   * Force-unlock a posterSet (admin use only)
   */
  async forceUnlock(
    posterSetId: string,
    type: 'generation' | 'dispatch' = 'generation',
  ): Promise<boolean> {
    try {
      const success = await concurrentLock.forceUnlock(posterSetId, type);
      if (success) {
        logger.warn('Force-unlocked posterSet', { posterSetId, type });
      }
      return success;
    } catch (error) {
      logger.error('Force unlock error', { posterSetId, type, error });
      throw error;
    }
  }

  /**
   * Check for and resolve stale locks
   */
  async checkAndResolveStale(posterSetId: string): Promise<{ staleGeneration: boolean; staleDispatch: boolean }> {
    try {
      const set = await posterSetRepo.byId(posterSetId);
      if (!set) {
        return { staleGeneration: false, staleDispatch: false };
      }

      const result = { staleGeneration: false, staleDispatch: false };

      // A healthy lock always carries a TTL, so Redis reclaims it if the worker
      // dies. TTL of -1 means "no expiry set" — that lock would block the set
      // forever, so it's the only case we clear by hand. (-2 = key already gone.)
      const genTTL = await concurrentLock.getLockTTL(posterSetId, 'generation');
      if (genTTL === -1) {
        await concurrentLock.forceUnlock(posterSetId, 'generation');
        result.staleGeneration = true;
        logger.warn('Stale generation lock cleared (no TTL)', { posterSetId, status: set.status });
      }

      const dispatchTTL = await concurrentLock.getLockTTL(posterSetId, 'dispatch');
      if (dispatchTTL === -1) {
        await concurrentLock.forceUnlock(posterSetId, 'dispatch');
        result.staleDispatch = true;
        logger.warn('Stale dispatch lock cleared (no TTL)', { posterSetId, status: set.status });
      }

      return result;
    } catch (error) {
      logger.error('Check stale locks error', { posterSetId, error });
      throw error;
    }
  }
}

export const generationLockService = new GenerationLockService();
