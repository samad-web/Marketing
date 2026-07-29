import { Queue, QueueEvents, type ConnectionOptions } from 'bullmq';
import { Redis } from 'ioredis';
import { env } from '../config/env.js';
import { logger } from './logger.js';

export const connection = new Redis(env.redisUrl, {
  maxRetriesPerRequest: null,
});

// Without an 'error' listener an ioredis connection failure (e.g. Redis not
// running) emits an unhandled 'error' that can crash the process. Log once,
// throttled, so a down Redis degrades gracefully instead of taking the API down.
let lastRedisWarn = 0;
connection.on('error', (err: Error) => {
  const now = Date.now();
  if (now - lastRedisWarn > 30_000) {
    lastRedisWarn = now;
    logger.warn('Redis unavailable — queue/scheduler disabled until it is reachable', { err: err.message });
  }
});
// bullmq bundles its own ioredis copy; the instance is structurally identical.
export const conn = connection as unknown as ConnectionOptions;

export const QUEUE_NAMES = {
  generate: 'poster-generate',
  dispatch: 'poster-dispatch',
  zip: 'poster-zip',
  cachePrune: 'cache-prune',
} as const;

export interface GenerateJobData {
  clientId: string;
  templateId: string;
  formatIds: string[];
  rows?: number[];
  rowHashes?: string[];
  caption?: string;
  frequency?: string;
  waFormatId?: string;
  mode?: 'template' | 'ai';
  prompt?: string;
  posterSetId?: string; // For retry-formats jobs
  parameters?: any; // For bulk generation jobs
}

export interface DispatchJobData {
  // exactly one of posterSetId / assetScheduleId is set
  posterSetId?: string;
  assetScheduleId?: string;
  occurrenceTs: number;
}

export interface CachePruneJobData {
  reason?: string; // optional reason for logging
}

export const generateQueue = new Queue<GenerateJobData, unknown, string>(QUEUE_NAMES.generate, { connection: conn });
export const dispatchQueue = new Queue<DispatchJobData, unknown, string>(QUEUE_NAMES.dispatch, { connection: conn });
export const cachePruneQueue = new Queue<CachePruneJobData, unknown, string>(QUEUE_NAMES.cachePrune, { connection: conn });

export const generateEvents = new QueueEvents(QUEUE_NAMES.generate, { connection: conn });

export async function closeQueues() {
  await Promise.allSettled([
    generateQueue.close(),
    dispatchQueue.close(),
    cachePruneQueue.close(),
    generateEvents.close(),
  ]);
}
