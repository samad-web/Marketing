/**
 * Dispatch Worker — With Concurrent Lock Integration
 * Ensures only one worker dispatches a PosterSet at a time
 *
 * Prevents duplicate sends when:
 * - Same posterSetId is enqueued multiple times
 * - Multiple workers try to dispatch simultaneously
 * - Retry logic re-enqueues the same set
 */

import { logger } from '../lib/logger.js';
import { generationLockService } from '../services/generation-lock.service.js';
import { dispatchSet } from '../services/dispatch.service.js';
import type { DispatchJobData } from '../lib/queue.js';

/**
 * Process a dispatch job with lock protection
 */
export async function processDispatchWithLock(
  job: DispatchJobData,
  jobId: string,
): Promise<void> {
  if (!job.posterSetId) {
    throw new Error('posterSetId is required for dispatch job');
  }

  const posterSetId = job.posterSetId;
  const occurrenceTs = job.occurrenceTs;

  logger.info('[DISPATCH_WORKER] Starting with lock', { jobId, posterSetId, occurrenceTs });

  // Try to acquire dispatch lock
  const lockToken = await generationLockService.tryDispatching(posterSetId);
  if (!lockToken) {
    const error = `Cannot acquire dispatch lock for posterSet ${posterSetId} — already being dispatched`;
    logger.warn('[DISPATCH_WORKER] Lock failed', { jobId, posterSetId, error });
    throw new Error(error);
  }

  try {
    logger.info('[DISPATCH_WORKER] Lock acquired, starting dispatch', {
      jobId,
      posterSetId,
      occurrenceTs,
      lockToken,
    });

    // Execute dispatch
    await dispatchSet(posterSetId, occurrenceTs);

    logger.info('[DISPATCH_WORKER] Dispatch completed', {
      jobId,
      posterSetId,
      occurrenceTs,
    });
  } catch (error) {
    logger.error('[DISPATCH_WORKER] Dispatch failed', {
      jobId,
      posterSetId,
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  } finally {
    // Always release lock
    const released = await generationLockService.releaseDispatch(posterSetId, lockToken);
    if (released) {
      logger.debug('[DISPATCH_WORKER] Lock released', { jobId, posterSetId });
    } else {
      logger.warn('[DISPATCH_WORKER] Lock release failed', { jobId, posterSetId });
    }
  }
}

/**
 * Alternative: Using withLock helper (more concise)
 */
export async function processDispatchWithLockHelper(
  job: DispatchJobData,
  jobId: string,
): Promise<void> {
  if (!job.posterSetId) {
    throw new Error('posterSetId is required for dispatch job');
  }

  const posterSetId = job.posterSetId;
  const occurrenceTs = job.occurrenceTs;

  logger.info('[DISPATCH_WORKER] Starting', { jobId, posterSetId });

  await generationLockService.withDispatchLock(posterSetId, async () => {
    logger.info('[DISPATCH_WORKER] Lock acquired, starting dispatch', { jobId, posterSetId });

    await dispatchSet(posterSetId, occurrenceTs);

    logger.info('[DISPATCH_WORKER] Dispatch completed', { jobId, posterSetId });
  });
}
