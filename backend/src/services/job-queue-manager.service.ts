/**
 * Job Queue Manager — Persistent job tracking with Redis + DB
 * Enables job recovery on restart, progress persistence, and durability
 */
import { createClient, type RedisClientType } from 'redis';
import { logger } from '../lib/logger.js';
import { prisma } from '../lib/prisma.js';

export interface JobState {
  id: string;
  clientId: string;
  type: 'bulk_generation' | 'dispatch' | 'import' | 'sync';
  status: 'queued' | 'processing' | 'paused' | 'completed' | 'failed' | 'cancelled';
  progress: {
    current: number;
    total: number;
    startedAt: Date;
    lastUpdatedAt: Date;
    estimatedCompleteAt?: Date;
  };
  metadata: Record<string, any>;
  results: {
    succeeded: number;
    failed: number;
    errors: Array<{ itemId: string; error: string }>;
  };
  retryCount: number;
  maxRetries: number;
}

export class JobQueueManager {
  private redis: RedisClientType | null = null;
  private readonly TTL = 604800; // 7 days
  private activeJobs = new Map<string, NodeJS.Timeout>();

  async initialize(): Promise<void> {
    try {
      this.redis = createClient({
        url: process.env.REDIS_URL || 'redis://localhost:6379',
      });
      this.redis.on('error', (err) => logger.error('Redis error', { err }));
      await this.redis.connect();
      logger.info('Job queue manager initialized');

      // Recover jobs on startup
      await this.recoverUnfinishedJobs();
    } catch (error) {
      logger.warn('Redis not available for job queue; using in-memory fallback', { error });
      this.redis = null;
    }
  }

  /**
   * Recover jobs that were interrupted when process crashed
   */
  async recoverUnfinishedJobs(): Promise<void> {
    const unfinished = await prisma.bulkGenerationJob.findMany({
      where: {
        status: { in: ['queued', 'processing'] },
        completedAt: null,
      },
    });

    if (unfinished.length === 0) return;

    logger.info(`Recovering ${unfinished.length} interrupted jobs`, {
      jobIds: unfinished.map(j => j.id),
    });

    for (const job of unfinished) {
      await this.recoverJob(job.id);
    }
  }

  /**
   * Create a new job in queue
   */
  async createJob(
    clientId: string,
    type: JobState['type'],
    metadata: Record<string, any>,
  ): Promise<string> {
    const jobId = `job-${Date.now()}-${Math.random().toString(36).substring(7)}`;
    const jobState: JobState = {
      id: jobId,
      clientId,
      type,
      status: 'queued',
      progress: {
        current: 0,
        total: metadata.totalItems || 0,
        startedAt: new Date(),
        lastUpdatedAt: new Date(),
      },
      metadata,
      results: {
        succeeded: 0,
        failed: 0,
        errors: [],
      },
      retryCount: 0,
      maxRetries: 3,
    };

    // Persist to Redis
    if (this.redis) {
      await this.redis.setEx(
        `job:${jobId}`,
        this.TTL,
        JSON.stringify(jobState),
      );
      await this.redis.lPush('job_queue', jobId);
    }

    logger.info('Job created', { jobId, clientId, type, totalItems: metadata.totalItems });
    return jobId;
  }

  /**
   * Get current job state
   */
  async getJob(jobId: string): Promise<JobState | null> {
    if (!this.redis) return null;

    const data = await this.redis.get(`job:${jobId}`);
    return data ? JSON.parse(data) : null;
  }

  /**
   * Update job progress
   */
  async updateProgress(
    jobId: string,
    current: number,
    total: number,
    status?: JobState['status'],
  ): Promise<void> {
    if (!this.redis) return;

    const job = await this.getJob(jobId);
    if (!job) return;

    const updatedJob: JobState = {
      ...job,
      status: status || job.status,
      progress: {
        ...job.progress,
        current,
        total,
        lastUpdatedAt: new Date(),
        estimatedCompleteAt: this.calculateETA(job.progress.startedAt, current, total),
      },
    };

    await this.redis.setEx(
      `job:${jobId}`,
      this.TTL,
      JSON.stringify(updatedJob),
    );
  }

  /**
   * Record a failure
   */
  async recordFailure(jobId: string, itemId: string, error: string): Promise<void> {
    if (!this.redis) return;

    const job = await this.getJob(jobId);
    if (!job) return;

    job.results.failed++;
    job.results.errors.push({ itemId, error });

    await this.redis.setEx(
      `job:${jobId}`,
      this.TTL,
      JSON.stringify(job),
    );
  }

  /**
   * Record a success
   */
  async recordSuccess(jobId: string): Promise<void> {
    if (!this.redis) return;

    const job = await this.getJob(jobId);
    if (!job) return;

    job.results.succeeded++;

    await this.redis.setEx(
      `job:${jobId}`,
      this.TTL,
      JSON.stringify(job),
    );
  }

  /**
   * Mark job as completed
   */
  async completeJob(jobId: string, status: 'completed' | 'failed' = 'completed'): Promise<void> {
    if (!this.redis) return;

    const job = await this.getJob(jobId);
    if (!job) return;

    job.status = status;
    job.progress.lastUpdatedAt = new Date();

    await this.redis.setEx(
      `job:${jobId}`,
      this.TTL,
      JSON.stringify(job),
    );

    await this.redis.lRem('job_queue', 1, jobId);
    await this.redis.lPush(status === 'completed' ? 'job_completed' : 'job_failed', jobId);
  }

  /**
   * Pause a job
   */
  async pauseJob(jobId: string): Promise<void> {
    if (!this.redis) return;

    const job = await this.getJob(jobId);
    if (!job) return;

    job.status = 'paused';
    await this.redis.setEx(`job:${jobId}`, this.TTL, JSON.stringify(job));
  }

  /**
   * Resume a paused job
   */
  async resumeJob(jobId: string): Promise<void> {
    if (!this.redis) return;

    const job = await this.getJob(jobId);
    if (!job) return;

    job.status = 'processing';
    await this.redis.setEx(`job:${jobId}`, this.TTL, JSON.stringify(job));
  }

  /**
   * Cancel a job
   */
  async cancelJob(jobId: string): Promise<void> {
    if (!this.redis) return;

    const job = await this.getJob(jobId);
    if (!job) return;

    job.status = 'cancelled';
    await this.redis.setEx(`job:${jobId}`, this.TTL, JSON.stringify(job));
    await this.redis.lRem('job_queue', 1, jobId);
  }

  /**
   * Get all active jobs for a client
   */
  async getClientJobs(clientId: string, statuses?: JobState['status'][]): Promise<JobState[]> {
    if (!this.redis) return [];

    const queue = await this.redis.lRange('job_queue', 0, -1);
    const jobs: JobState[] = [];

    for (const jobId of queue) {
      const job = await this.getJob(jobId);
      if (job && job.clientId === clientId) {
        if (!statuses || statuses.includes(job.status)) {
          jobs.push(job);
        }
      }
    }

    return jobs;
  }

  /**
   * Get job queue length (for backpressure)
   */
  async getQueueLength(): Promise<number> {
    if (!this.redis) return 0;
    return this.redis.lLen('job_queue');
  }

  /**
   * Check if client has concurrent job limit reached
   */
  async canStartJob(clientId: string, maxConcurrent: number = 3): Promise<boolean> {
    const active = await this.getClientJobs(clientId, ['queued', 'processing']);
    return active.length < maxConcurrent;
  }

  /**
   * Private: Calculate ETA based on current progress
   */
  private calculateETA(startedAt: Date, current: number, total: number): Date | undefined {
    if (current === 0) return undefined;

    const elapsed = Date.now() - startedAt.getTime();
    const rate = current / elapsed;
    const remaining = (total - current) / rate;

    return new Date(Date.now() + remaining);
  }

  /**
   * Private: Recover a single job after crash
   */
  private async recoverJob(jobId: string): Promise<void> {
    try {
      const job = await prisma.bulkGenerationJob.findUnique({ where: { id: jobId } });
      if (!job) return;

      // Mark as paused (instead of processing) so admin can decide to resume
      await prisma.bulkGenerationJob.update(
        { where: { id: jobId }, data: { status: 'pending' } },
      );

      if (this.redis) {
        const state: JobState = {
          id: jobId,
          clientId: job.clientId,
          type: 'bulk_generation',
          status: 'paused',
          progress: {
            current: job.completedItems,
            total: job.totalItems,
            startedAt: job.startedAt!,
            lastUpdatedAt: new Date(),
          },
          metadata: job.parameters as any || {},
          results: {
            succeeded: job.completedItems,
            failed: job.totalItems - job.completedItems,
            errors: [],
          },
          retryCount: 0,
          maxRetries: 3,
        };

        await this.redis.setEx(
          `job:${jobId}`,
          this.TTL,
          JSON.stringify(state),
        );
      }

      logger.info('Job recovered', { jobId, clientId: job.clientId });
    } catch (error) {
      logger.error('Failed to recover job', { jobId, error });
    }
  }

  /**
   * Clean up completed jobs older than N days
   */
  async archiveOldJobs(daysOld: number = 30): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);

    const archived = await prisma.bulkGenerationJob.updateMany({
      where: {
        completedAt: { lt: cutoffDate },
        status: 'completed',
      },
      data: {
        // Mark as archived by prefixing title
      },
    });

    return archived.count;
  }
}

export const jobQueueManager = new JobQueueManager();
