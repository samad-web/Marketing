/**
 * Generation Worker — With Concurrent Lock Integration
 * Ensures only one worker processes a PosterSet at a time
 *
 * Integration pattern:
 * 1. Acquire lock before generation starts
 * 2. If lock fails, job is automatically retried
 * 3. Release lock on completion (success or failure)
 * 4. TTL-based auto-unlock prevents deadlocks
 */

import { logger } from '../lib/logger.js';
import { generationLockService } from '../services/generation-lock.service.js';
import { bulkGenerationService } from '../services/bulk-generation.service.js';
import type { GenerateJobData } from '../lib/queue.js';

/**
 * Process a generation job with lock protection
 */
export async function processGenerationWithLock(job: GenerateJobData, jobId: string): Promise<void> {
  const posterSetId = job.posterSetId || `${job.templateId}-batch-${Date.now()}`;

  logger.info('[GENERATION_WORKER] Starting with lock', { jobId, posterSetId });

  // Try to acquire lock
  const lockToken = await generationLockService.tryGenerating(posterSetId);
  if (!lockToken) {
    const error = `Cannot acquire lock for posterSet ${posterSetId} — already being generated`;
    logger.warn('[GENERATION_WORKER] Lock failed', { jobId, posterSetId, error });
    throw new Error(error);
  }

  try {
    logger.info('[GENERATION_WORKER] Lock acquired, starting generation', { jobId, posterSetId, lockToken });

    // Validate posterSetId for retry-formats jobs
    if (job.posterSetId) {
      // Check if posterSet still exists
      const set = await posterSetRepo.byId(job.posterSetId);
      if (!set) {
        throw new Error(`PosterSet ${job.posterSetId} not found`);
      }
    }

    // Execute generation
    const result = await bulkGenerationService.processBulkGeneration(
      job.clientId,
      job.templateId,
      job.formatIds,
      [posterSetId],
      {
        mode: job.mode || 'template',
        caption: job.caption,
        frequency: job.frequency as any,
      },
    );

    logger.info('[GENERATION_WORKER] Generation completed', {
      jobId,
      posterSetId,
      status: result.status,
      resultCount: result.results.length,
    });
  } catch (error) {
    logger.error('[GENERATION_WORKER] Generation failed', {
      jobId,
      posterSetId,
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  } finally {
    // Always release lock
    const released = await generationLockService.releaseGeneration(posterSetId, lockToken);
    if (released) {
      logger.debug('[GENERATION_WORKER] Lock released', { jobId, posterSetId });
    } else {
      logger.warn('[GENERATION_WORKER] Lock release failed', { jobId, posterSetId });
    }
  }
}

/**
 * Alternative: Using withLock helper (more concise)
 */
export async function processGenerationWithLockHelper(
  job: GenerateJobData,
  jobId: string,
): Promise<void> {
  const posterSetId = job.posterSetId || `${job.templateId}-batch-${Date.now()}`;

  logger.info('[GENERATION_WORKER] Starting', { jobId, posterSetId });

  await generationLockService.withGenerationLock(posterSetId, async () => {
    logger.info('[GENERATION_WORKER] Lock acquired, starting generation', { jobId, posterSetId });

    const result = await bulkGenerationService.processBulkGeneration(
      job.clientId,
      job.templateId,
      job.formatIds,
      [posterSetId],
      {
        mode: job.mode || 'template',
        caption: job.caption,
        frequency: job.frequency as any,
      },
    );

    logger.info('[GENERATION_WORKER] Generation completed', {
      jobId,
      posterSetId,
      status: result.status,
    });
  });
}

// Import for reference
import { posterSetRepo } from '../repositories/index.js';
