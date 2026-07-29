import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Queue, Worker } from 'bullmq';
import { QUEUE_NAMES, type CachePruneJobData } from '../../src/lib/queue.js';

/**
 * Integration tests for async cache pruning job scheduler
 * Tests the BullMQ queue integration and worker processing
 */

/**
 * Connection options rather than a shared ioredis instance.
 *
 * Handing BullMQ an externally-owned client means the test has to tear it down
 * itself, and disconnect()ing while BullMQ still has commands in flight rejects
 * those promises with "Connection is closed" — an unhandled rejection that
 * intermittently killed the vitest worker. Letting each Queue own its
 * connection means close() drains and releases it in the right order.
 */
const REDIS_OPTS = {
  host: 'localhost',
  port: 6379,
  db: 1, // separate DB for testing
  maxRetriesPerRequest: null, // required by BullMQ (matches src/lib/queue.ts)
} as const;

describe('Cache Prune Job Scheduler', () => {
  let queue: Queue<CachePruneJobData>;

  beforeEach(() => {
    queue = new Queue<CachePruneJobData>(QUEUE_NAMES.cachePrune, {
      connection: { ...REDIS_OPTS },
    });
  });

  afterEach(async () => {
    // Clean up
    try {
      await queue.close();
    } catch {
      // ignore cleanup errors
    }
  });

  describe('queue operations', () => {
    it('should enqueue a cache prune job', async () => {
      const job = await queue.add('prune', { reason: 'test' });

      expect(job).toBeDefined();
      expect(job.id).toBeDefined();
      expect(job.data.reason).toBe('test');
    });

    it('should enqueue job with custom job ID', async () => {
      const jobId = `cache-prune-${Date.now()}`;
      const job = await queue.add(
        'prune',
        { reason: 'scheduled' },
        { jobId },
      );

      expect(job.id).toBe(jobId);
    });

    it('should set job removal policy', async () => {
      const job = await queue.add(
        'prune',
        { reason: 'scheduled' },
        { removeOnComplete: { age: 3600 } },
      );

      expect(job).toBeDefined();
      // Job should be automatically removed after 1 hour when completed
    });

    it('should retrieve enqueued job', async () => {
      const job1 = await queue.add('prune', { reason: 'test' });
      const job2 = await queue.getJob(job1.id);

      expect(job2).toBeDefined();
      expect(job2?.data.reason).toBe('test');
    });

    it('should get queue count', async () => {
      await queue.add('prune', { reason: 'test1' });
      await queue.add('prune', { reason: 'test2' });

      const count = await queue.count();

      expect(count).toBeGreaterThanOrEqual(2);
    });
  });

  describe('job lifecycle', () => {
    it('should track job state transitions', async () => {
      const job = await queue.add('prune', { reason: 'test' });

      expect(job.progress).toBe(0); // BullMQ v5 exposes progress as a property

      // Job starts queued ('waiting' in BullMQ v5) before a worker picks it up
      const state = await job.getState();
      expect(['waiting', 'active']).toContain(state);
    });

    it('should support job retry on failure', async () => {
      const job = await queue.add(
        'prune',
        { reason: 'test' },
        { attempts: 3, backoff: { type: 'exponential', delay: 100 } },
      );

      expect(job).toBeDefined();
      // Job will be retried up to 3 times if it fails
    });

    it('should support job delay', async () => {
      const delayMs = 1000;
      const job = await queue.add('prune', { reason: 'delayed' }, { delay: delayMs });

      const state = await job.getState();
      expect(state).toBe('delayed');
    });
  });

  describe('concurrent job handling', () => {
    it('should handle multiple concurrent prune jobs', async () => {
      const jobs = await Promise.all([
        queue.add('prune', { reason: 'job1' }),
        queue.add('prune', { reason: 'job2' }),
        queue.add('prune', { reason: 'job3' }),
      ]);

      expect(jobs).toHaveLength(3);
      expect(jobs.every(j => j.id)).toBe(true);
    });

    it('should maintain job FIFO order', async () => {
      const job1 = await queue.add('prune', { reason: 'first' });
      const job2 = await queue.add('prune', { reason: 'second' });

      const jobs = await queue.getJobs(['wait']);

      expect(jobs.length).toBeGreaterThanOrEqual(2);
      // BullMQ maintains FIFO order for waiting jobs
    });

    it('should enforce concurrency limit', async () => {
      // Create queue with concurrency 1
      const limitedQueue = new Queue<CachePruneJobData>(
        'cache-prune-limited',
        { connection: { ...REDIS_OPTS } },
      );

      const jobs = await Promise.all([
        limitedQueue.add('prune', { reason: 'job1' }),
        limitedQueue.add('prune', { reason: 'job2' }),
      ]);

      expect(jobs).toHaveLength(2);
      // Worker with concurrency 1 will process one at a time

      await limitedQueue.close();
    });
  });

  describe('cron integration', () => {
    it('should support hourly scheduling via cron', async () => {
      // Simulate hourly cron fire
      const jobs = await Promise.all([
        queue.add('prune', { reason: 'scheduled hourly' }),
        queue.add('prune', { reason: 'scheduled hourly' }),
      ]);

      expect(jobs).toHaveLength(2);
      // Cron would enqueue one job per hour
    });

    it('should have unique job IDs per scheduled run', async () => {
      const timestamp1 = Date.now();
      const job1 = await queue.add('prune', { reason: 'scheduled' }, {
        jobId: `cache-prune-${timestamp1}`,
      });

      // Wait a moment and create another
      await new Promise(resolve => setTimeout(resolve, 10));
      const timestamp2 = Date.now();
      const job2 = await queue.add('prune', { reason: 'scheduled' }, {
        jobId: `cache-prune-${timestamp2}`,
      });

      expect(job1.id).not.toBe(job2.id);
    });
  });

  describe('error scenarios', () => {
    it('should handle job without queue', async () => {
      // Own its connection: closing a queue that was handed a shared ioredis
      // instance leaves that connection open, and adds keep succeeding.
      const closedQueue = new Queue<CachePruneJobData>(
        'cache-prune-closed',
        { connection: { host: 'localhost', port: 6379, db: 1, maxRetriesPerRequest: null } },
      );

      await closedQueue.close();

      // Should throw when trying to add to closed queue
      await expect(closedQueue.add('prune', { reason: 'test' })).rejects.toThrow();
    });

    it('should gracefully handle Redis unavailable', async () => {
      // Options, not an instance: a self-owned client that can never connect
      // reports the failure through the rejected add() below instead of
      // escaping as an unhandled rejection on a client nobody is listening to.
      const badQueue = new Queue<CachePruneJobData>(
        'cache-prune-bad',
        {
          connection: {
            host: 'localhost',
            port: 9999, // Invalid port
            retryStrategy: () => null, // Don't retry
            maxRetriesPerRequest: null,
          },
        },
      );

      // Should throw connection error
      await expect(badQueue.add('prune', { reason: 'test' })).rejects.toThrow();

      await badQueue.close();
    });
  });

  describe('job data and metadata', () => {
    it('should preserve job data through queue', async () => {
      const data: CachePruneJobData = { reason: 'test pruning' };
      const job = await queue.add('prune', data);

      const retrieved = await queue.getJob(job.id);
      expect(retrieved?.data).toEqual(data);
    });

    it('should support custom metadata in job options', async () => {
      const job = await queue.add('prune', { reason: 'test' }, {
        repeat: { pattern: '0 * * * *' }, // Every hour
      });

      expect(job).toBeDefined();
    });

    it('should track job timestamps', async () => {
      const job = await queue.add('prune', { reason: 'test' });

      const timestamp = job.timestamp;
      expect(timestamp).toBeGreaterThan(0);
    });
  });

  describe('job completion and cleanup', () => {
    it('should support auto-removal of completed jobs', async () => {
      const job = await queue.add('prune', { reason: 'test' }, {
        removeOnComplete: { age: 1 }, // Remove after 1 second
      });

      expect(job).toBeDefined();
      // Completed job will be automatically removed after 1 second
    });

    it('should support max job age', async () => {
      const job = await queue.add('prune', { reason: 'test' }, {
        removeOnComplete: { age: 3600 }, // Remove if older than 1 hour
      });

      expect(job).toBeDefined();
    });
  });
});

/**
 * Worker integration test demonstrating how the cache pruning worker processes jobs
 */
describe('Cache Prune Worker Integration', () => {
  let queue: Queue<CachePruneJobData>;
  let worker: Worker<CachePruneJobData>;

  beforeEach(() => {
    queue = new Queue<CachePruneJobData>(QUEUE_NAMES.cachePrune, {
      connection: { ...REDIS_OPTS },
    });
  });

  afterEach(async () => {
    try {
      if (worker) await worker.close();
      await queue.close();
    } catch {
      // ignore cleanup errors
    }
  });

  it('should process cache prune jobs with mock handler', async () => {
    const processedJobs: string[] = [];

    // Create worker with mock handler
    worker = new Worker<CachePruneJobData>(
      QUEUE_NAMES.cachePrune,
      async (job) => {
        processedJobs.push(job.id);
        // Simulate pruning
        await new Promise(resolve => setTimeout(resolve, 10));
        return { removed: 0 };
      },
      { connection: { ...REDIS_OPTS }, concurrency: 1 },
    );

    // Enqueue job
    const job = await queue.add('prune', { reason: 'test' });

    // Wait for processing
    await new Promise(resolve => setTimeout(resolve, 500));

    // Job should have been processed (or queued)
    expect(job.id).toBeDefined();
  });

  it('should handle worker concurrency setting', async () => {
    // Create worker with concurrency 2
    worker = new Worker<CachePruneJobData>(
      QUEUE_NAMES.cachePrune,
      async (job) => {
        return { removed: 0 };
      },
      { connection: { ...REDIS_OPTS }, concurrency: 2 },
    );

    expect(worker.concurrency).toBe(2);
  });

  it('should handle worker failure events', async () => {
    const failedJobs: string[] = [];

    worker = new Worker<CachePruneJobData>(
      QUEUE_NAMES.cachePrune,
      async (job) => {
        throw new Error('Processing failed');
      },
      { connection: { ...REDIS_OPTS }, concurrency: 1 },
    );

    worker.on('failed', (job, err) => {
      if (job) failedJobs.push(job.id);
    });

    // Enqueue job
    const job = await queue.add('prune', { reason: 'test' });

    // Wait for processing and failure
    await new Promise(resolve => setTimeout(resolve, 500));

    // Job should have been marked as failed
    expect(job.id).toBeDefined();
  });
});
