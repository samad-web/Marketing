import { redis } from './redis.js';
import { logger } from './logger.js';

/**
 * Cancellation management for long-running operations.
 * Allows safe interruption of generation jobs.
 */

/**
 * Request cancellation of a job.
 */
export async function requestCancellation(jobId: string): Promise<boolean> {
  try {
    const key = `cancel:${jobId}`;
    await redis.setex(key, 3600, 'cancelled'); // 1 hour TTL
    logger.info('Cancellation requested', { jobId });
    return true;
  } catch (err) {
    logger.error('Failed to request cancellation', { jobId, err: String(err) });
    return false;
  }
}

/**
 * Check if a job has been cancelled.
 */
export async function isCancelled(jobId: string): Promise<boolean> {
  try {
    const key = `cancel:${jobId}`;
    const exists = await redis.exists(key);
    return exists === 1;
  } catch (err) {
    logger.error('Failed to check cancellation status', { jobId, err: String(err) });
    return false;
  }
}

/**
 * Clear cancellation flag (called when operation completes).
 */
export async function clearCancellation(jobId: string): Promise<boolean> {
  try {
    const key = `cancel:${jobId}`;
    const deleted = await redis.del(key);
    logger.debug('Cancellation flag cleared', { jobId });
    return deleted === 1;
  } catch (err) {
    logger.error('Failed to clear cancellation flag', { jobId, err: String(err) });
    return false;
  }
}
