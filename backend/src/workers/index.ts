import { Worker } from 'bullmq';
import { conn, QUEUE_NAMES, type GenerateJobData, type DispatchJobData, type CachePruneJobData } from '../lib/queue.js';
import { runGeneration, retryFailedFormats } from '../services/generate.service.js';
import { dispatchSet, dispatchAssetSchedule } from '../services/dispatch.service.js';
import * as cache from '../services/cache.service.js';
import { progressBus } from '../lib/events.js';
import { logger } from '../lib/logger.js';
import type { Frequency } from '@poster/shared';

/**
 * BullMQ workers. Run alongside the API (started by server.ts in dev) or as a
 * dedicated process (`npm run worker`) for horizontal scaling. Concurrency +
 * the Evolution throttle bound parallel sends.
 */

const generateWorker = new Worker<GenerateJobData>(
  QUEUE_NAMES.generate,
  async (job) => {
    logger.info('generate job start', { id: job.id, clientId: job.data.clientId });
    try {
      return await runGeneration({
        jobId: job.id,
        clientId: job.data.clientId,
        templateId: job.data.templateId,
        formatIds: job.data.formatIds,
        rows: job.data.rows,
        rowHashes: job.data.rowHashes,
        caption: job.data.caption,
        frequency: job.data.frequency as Frequency | undefined,
        mode: job.data.mode,
        prompt: job.data.prompt,
      });
    } catch (err) {
      progressBus.publish(job.data.clientId, { type: 'error', message: String(err) });
      throw err;
    }
  },
  { connection: conn, concurrency: 2 },
);

// Retry failed formats worker
interface RetryFormatsJobData {
  posterSetId: string;
  clientId: string;
  templateId: string;
  formatIds: string[];
  mode?: 'template' | 'ai';
  prompt?: string;
}

const retryFormatsWorker = new Worker<RetryFormatsJobData>(
  'retry-formats',
  async (job) => {
    logger.info('retry formats job start', { id: job.id, posterSetId: job.data.posterSetId });
    try {
      return await retryFailedFormats({
        posterSetId: job.data.posterSetId,
        clientId: job.data.clientId,
        templateId: job.data.templateId,
        formatIds: job.data.formatIds,
        mode: job.data.mode as 'template' | 'ai' | undefined,
        prompt: job.data.prompt,
      });
    } catch (err) {
      progressBus.publish(job.data.clientId, { type: 'error', message: String(err) });
      throw err;
    }
  },
  { connection: conn, concurrency: 2 },
);

const dispatchWorker = new Worker<DispatchJobData>(
  QUEUE_NAMES.dispatch,
  async (job) => {
    logger.info('dispatch job start', { id: job.id, data: job.data });
    if (job.data.assetScheduleId) await dispatchAssetSchedule(job.data.assetScheduleId, job.data.occurrenceTs);
    else if (job.data.posterSetId) await dispatchSet(job.data.posterSetId, job.data.occurrenceTs);
  },
  { connection: conn, concurrency: 4 },
);

const cachePruneWorker = new Worker<CachePruneJobData>(
  QUEUE_NAMES.cachePrune,
  async (job) => {
    logger.info('cache prune job start', { id: job.id, reason: job.data.reason });
    const removed = await cache.pruneWithProgress(async (stats) => {
      logger.debug('cache prune progress', { ...stats, jobId: job.id });
    });
    logger.info('cache prune job completed', { id: job.id, removed });
    return { removed };
  },
  { connection: conn, concurrency: 1 },
);

for (const w of [generateWorker, dispatchWorker, retryFormatsWorker, cachePruneWorker]) {
  w.on('failed', (job, err) => logger.error('job failed', { id: job?.id, err: String(err) }));
  w.on('completed', (job) => logger.info('job completed', { id: job.id }));
}

export async function startWorkers() {
  logger.info('Workers started', { queues: Object.values(QUEUE_NAMES) });
}

export async function stopWorkers() {
  await Promise.allSettled([
    generateWorker.close(),
    dispatchWorker.close(),
    retryFormatsWorker.close(),
    cachePruneWorker.close(),
  ]);
}

// allow running standalone: `tsx src/workers/index.ts`
if (import.meta.url === `file://${process.argv[1]}`) {
  startWorkers();
}
