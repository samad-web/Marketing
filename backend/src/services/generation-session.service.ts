import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';

/**
 * Generation Session Service: Track and resume generation progress.
 * Enables resumable generation from checkpoints after crashes/cancellations.
 */

export interface CreateSessionInput {
  clientId: string;
  jobId: string;
  templateId: string;
  formatIds: string[];
  mode?: 'template' | 'ai';
  prompt?: string;
  totalRows: number;
}

/**
 * Create a new generation session.
 */
export async function createSession(input: CreateSessionInput): Promise<string> {
  try {
    const session = await prisma.generationSession.create({
      data: {
        clientId: input.clientId,
        jobId: input.jobId,
        templateId: input.templateId,
        formatIds: input.formatIds,
        mode: input.mode || 'template',
        prompt: input.prompt || null,
        totalRows: input.totalRows,
        status: 'in_progress',
      },
    });

    logger.info('Generation session created', {
      sessionId: session.id,
      jobId: input.jobId,
      clientId: input.clientId,
      totalRows: input.totalRows,
    });

    return session.id;
  } catch (err) {
    logger.error('Failed to create generation session', { err: String(err) });
    throw err;
  }
}

/**
 * Get an incomplete session for resumption.
 */
export async function getIncompleteSession(jobId: string) {
  try {
    return await prisma.generationSession.findUnique({
      where: { jobId },
    });
  } catch (err) {
    logger.error('Failed to get session', { jobId, err: String(err) });
    return null;
  }
}

/**
 * Checkpoint: Update session progress after processing a row.
 */
export async function checkpointRow(
  sessionId: string,
  rowIndex: number,
  completedSets: number,
  completedPosters: number
): Promise<boolean> {
  try {
    await prisma.generationSession.update({
      where: { id: sessionId },
      data: {
        currentRowIndex: rowIndex,
        completedSets,
        completedPosters,
      },
    });

    logger.debug('Session checkpoint saved', {
      sessionId,
      rowIndex,
      completedSets,
      completedPosters,
    });

    return true;
  } catch (err) {
    logger.error('Failed to checkpoint session', { sessionId, err: String(err) });
    return false;
  }
}

/**
 * Mark session as completed.
 */
export async function completeSession(sessionId: string): Promise<boolean> {
  try {
    await prisma.generationSession.update({
      where: { id: sessionId },
      data: {
        status: 'completed',
        completedAt: new Date(),
      },
    });

    logger.info('Generation session completed', { sessionId });
    return true;
  } catch (err) {
    logger.error('Failed to complete session', { sessionId, err: String(err) });
    return false;
  }
}

/**
 * Mark session as failed with error message.
 */
export async function failSession(sessionId: string, error: string): Promise<boolean> {
  try {
    await prisma.generationSession.update({
      where: { id: sessionId },
      data: {
        status: 'failed',
        error,
        completedAt: new Date(),
      },
    });

    logger.warn('Generation session failed', { sessionId, error });
    return true;
  } catch (err) {
    logger.error('Failed to mark session as failed', { sessionId, err: String(err) });
    return false;
  }
}

/**
 * Mark session as cancelled.
 */
export async function cancelSession(sessionId: string): Promise<boolean> {
  try {
    await prisma.generationSession.update({
      where: { id: sessionId },
      data: {
        status: 'cancelled',
        completedAt: new Date(),
      },
    });

    logger.info('Generation session cancelled', { sessionId });
    return true;
  } catch (err) {
    logger.error('Failed to cancel session', { sessionId, err: String(err) });
    return false;
  }
}

/**
 * Cleanup: Delete old completed/failed sessions (older than 7 days).
 */
export async function cleanupOldSessions(): Promise<number> {
  try {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 7);

    const deleted = await prisma.generationSession.deleteMany({
      where: {
        completedAt: { lt: cutoff },
        status: { in: ['completed', 'failed', 'cancelled'] },
      },
    });

    if (deleted.count > 0) {
      logger.info('Old generation sessions cleaned up', { count: deleted.count });
    }

    return deleted.count;
  } catch (err) {
    logger.error('Failed to cleanup old sessions', { err: String(err) });
    return 0;
  }
}
