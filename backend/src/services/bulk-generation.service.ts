import { logger } from '../lib/logger.js';
import { auditLogger, AuditAction } from '../lib/audit-logger.js';
import { retryAsync, retryOpenAi, retryDrive } from '../lib/retry.js';
import { getOrCreateCircuitBreaker } from '../lib/circuit-breaker.js';
import { GenerationError, RenderError, ExternalServiceError } from '../lib/errors.js';
import { posterSetRepo, posterRepo, formatRepo, templateRepo } from '../repositories/index.js';
import { prisma } from '../lib/prisma.js';
import type { Frequency } from '@poster/shared';
import * as cacheService from './cache.service.js';
import * as driveService from './drive.service.js';
import { renderPoster } from './image.service.js';
import { generatePoster } from './ai-image.service.js';

export interface BulkGenerationJob {
  id: string;
  clientId: string;
  templateId: string;
  formatIds: string[];
  totalSets: number;
  totalFormats: number;
  status: 'queued' | 'generating' | 'uploading' | 'complete' | 'failed' | 'cancelled';
  startedAt: Date;
  completedAt?: Date;
  results: GenerationResult[];
}

export interface GenerationResult {
  setId: string;
  formatId: string;
  status: 'success' | 'failed' | 'retried' | 'skipped';
  attempts: number;
  error?: string;
  durationMs: number;
  fileId?: string;
  driveId?: string;
  driveUrl?: string;
  cacheKey?: string;
}

export interface GenerationStats {
  total: number;
  succeeded: number;
  failed: number;
  skipped: number;
  retried: number;
  totalDurationMs: number;
  successRate: number;
}

export interface GenerationProgress {
  jobId: string;
  status: 'queued' | 'generating' | 'uploading' | 'complete' | 'failed' | 'cancelled';
  progress: {
    done: number;
    total: number;
    failureCount: number;
    successCount: number;
  };
  stats: GenerationStats;
  message: string;
  timestamp: Date;
}

export class BulkGenerationService {
  private readonly imageCircuitBreaker = getOrCreateCircuitBreaker({
    name: 'image-rendering',
    failureThreshold: 5,
    timeout: 60000,
  });

  private readonly aiCircuitBreaker = getOrCreateCircuitBreaker({
    name: 'openai-api',
    failureThreshold: 3,
    timeout: 120000,
  });

  private readonly driveCircuitBreaker = getOrCreateCircuitBreaker({
    name: 'google-drive',
    failureThreshold: 5,
    timeout: 60000,
  });

  private jobProgressMap = new Map<string, GenerationProgress>();

  /**
   * Process a bulk generation job with:
   * - Retry logic for transient failures
   * - Circuit breakers for cascade prevention
   * - Error aggregation for partial success
   * - Progress tracking for UI updates
   * - Drive upload + cache persistence
   * - Job state persistence
   */
  async processBulkGeneration(
    clientId: string,
    templateId: string,
    formatIds: string[],
    posterSetIds: string[],
    options: {
      mode?: 'template' | 'ai';
      caption?: string;
      frequency?: Frequency;
    } = {},
  ): Promise<BulkGenerationJob> {
    const jobId = `job-${Date.now()}-${Math.random().toString(36).substring(7)}`;
    const startTime = Date.now();
    const job: BulkGenerationJob = {
      id: jobId,
      clientId,
      templateId,
      formatIds,
      totalSets: posterSetIds.length,
      totalFormats: formatIds.length,
      status: 'queued',
      startedAt: new Date(),
      results: [],
    };

    // Persist job to database
    await prisma.bulkGenerationJob.create({
      data: {
        id: jobId,
        clientId,
        title: `Bulk Generation ${jobId}`,
        type: options.mode || 'template',
        status: 'queued',
        parameters: {
          templateId,
          formatIds,
          mode: options.mode,
          caption: options.caption,
        } as any,
        completedItems: 0,
        totalItems: posterSetIds.length * formatIds.length,
      },
    });

    logger.info('Bulk generation job started', {
      jobId,
      clientId,
      templateId,
      setCount: posterSetIds.length,
      formatCount: formatIds.length,
    });

    await auditLogger.logAction(AuditAction.GENERATION_START, {
      clientId,
      resourceType: 'BulkGenerationJob',
      resourceId: jobId,
      metadata: {
        setCount: posterSetIds.length,
        formatCount: formatIds.length,
        mode: options.mode || 'template',
      },
    });

    try {
      job.status = 'generating';
      await this.updateJobProgress(jobId, 'generating', 0, posterSetIds.length * formatIds.length);
      logger.info('Generation started', { jobId, setCount: posterSetIds.length });

      // Generate all posters with error aggregation
      let completedCount = 0;
      for (const setId of posterSetIds) {
        for (const formatId of formatIds) {
          const result = await this.generateSingleFormat(
            clientId,
            setId,
            templateId,
            formatId,
            options,
          );
          job.results.push(result);
          completedCount++;

          // Update progress
          const stats = this.calculateStats(job.results);
          await this.updateJobProgress(jobId, 'generating', completedCount, posterSetIds.length * formatIds.length, stats);

          logger.debug('Generation progress', {
            jobId,
            done: stats.succeeded,
            total: stats.total,
            failed: stats.failed,
          });
        }
      }

      // Check for overall failure
      const stats = this.calculateStats(job.results);
      if (stats.succeeded === 0) {
        throw new GenerationError(
          `All ${stats.total} formats failed to generate`,
          { failedFormats: job.results },
        );
      }

      // Upload to Drive with retry logic
      if (stats.succeeded > 0) {
        job.status = 'uploading';
        await this.updateJobProgress(jobId, 'uploading', 0, posterSetIds.length * formatIds.length);

        logger.info('Uploading successful formats to Drive', {
          jobId,
          count: stats.succeeded,
        });

        await this.uploadSuccessfulPosters(clientId, job.results);
      }

      job.status = 'complete';
      job.completedAt = new Date();

      logger.info('Bulk generation job completed', {
        jobId,
        clientId,
        stats,
        durationMs: Date.now() - startTime,
      });

      await auditLogger.logAction(AuditAction.GENERATION_COMPLETE, {
        clientId,
        resourceType: 'BulkGenerationJob',
        resourceId: jobId,
        metadata: { stats, durationMs: Date.now() - startTime },
      });

      // Update job in database
      await prisma.bulkGenerationJob.update({
        where: { id: jobId },
        data: {
          status: 'complete',
          completedAt: new Date(),
          completedItems: stats.succeeded,
          parameters: { ...((job as any).parameters || {}), results: job.results } as any,
        },
      });

      await this.updateJobProgress(jobId, 'complete', stats.succeeded, stats.total, stats);

      return job;
    } catch (error) {
      job.status = 'failed';
      job.completedAt = new Date();

      logger.error('Bulk generation job failed', {
        jobId,
        clientId,
        error,
        durationMs: Date.now() - startTime,
      });

      await auditLogger.logFailure(
        AuditAction.GENERATION_FAILED,
        {
          clientId,
          resourceType: 'BulkGenerationJob',
          resourceId: jobId,
        },
        error instanceof Error ? error : new Error(String(error)),
      );

      // Update job in database
      await prisma.bulkGenerationJob.update({
        where: { id: jobId },
        data: {
          status: 'failed',
          completedAt: new Date(),
          errorMessage: error instanceof Error ? error.message : String(error),
        },
      }).catch(err => logger.warn('Failed to update job error status', { jobId, error: err }));

      await this.updateJobProgress(jobId, 'failed', 0, job.totalSets * job.totalFormats);

      throw error;
    }
  }

  /**
   * Generate a single format with retry logic and circuit breaker protection
   */
  private async generateSingleFormat(
    clientId: string,
    setId: string,
    templateId: string,
    formatId: string,
    options: { mode?: 'template' | 'ai'; caption?: string; frequency?: Frequency },
  ): Promise<GenerationResult> {
    const startTime = Date.now();
    let attempts = 0;
    const maxRetries = 2;

    while (attempts < maxRetries + 1) {
      try {
        attempts++;

        // Get template and format
        const template = await templateRepo.byId(templateId);
        if (!template) throw new GenerationError('Template not found', { templateId });

        const formats = await formatRepo.byIds([formatId]);
        const format = formats[0];
        if (!format) throw new GenerationError('Format not found', { formatId });

        // Render poster with circuit breaker protection
        let buffer: Buffer;

        if (options.mode === 'ai' && options.caption) {
          // AI generation mode
          buffer = await this.aiCircuitBreaker.execute(async () => {
            return retryOpenAi(async () => {
              return generatePoster(options.caption!, format.width, format.height);
            });
          });
        } else {
          // Template-based rendering
          buffer = await this.imageCircuitBreaker.execute(async () => {
            const rowData = {
              slug: setId.substring(0, 20),
              kicker: 'Poster',
              headline: options.caption || 'Generated',
              sub: '',
              cta: 'Learn More',
              badge: undefined,
              logo: '',
              palette: ['#000000', '#CCCCCC', '#FFFFFF'] as [string, string, string],
              on: undefined,
            };
            return renderPoster(rowData, {
              width: format.width,
              height: format.height,
              style: 'banner',
              safeZone: { top: 20, right: 20, bottom: 20, left: 20 },
            });
          });
        }

        if (!buffer || buffer.length === 0) {
          throw new RenderError('Generated buffer is empty', formatId);
        }

        // Cache the rendered image
        const cacheKey = `${setId}:${formatId}:${Date.now()}`;
        await cacheService.put(clientId, cacheKey, buffer);

        // Get client for Drive upload
        const client = await prisma.client.findUnique({ where: { id: clientId } });
        if (!client) throw new Error('Client not found');

        // Upload to Drive with retry
        let driveId: string | undefined;
        let driveUrl: string | undefined;
        try {
          const driveResult = await this.driveCircuitBreaker.execute(async () => {
            return retryDrive(async () => {
              const set = await posterSetRepo.byId(setId);
              if (!set) throw new Error('Poster set not found');

              const now = new Date();
              const folderPath = await driveService.generatedFolderPath(
                client,
                now.getFullYear().toString(),
                String(now.getMonth() + 1).padStart(2, '0'),
                set.caption?.substring(0, 50) || setId,
              );

              return driveService.uploadPng(
                client,
                folderPath,
                `${formatId}-${Date.now()}.png`,
                buffer,
              );
            });
          });

          driveId = driveResult.fileId;
          driveUrl = driveResult.webContentLink;
        } catch (driveError) {
          logger.warn('Drive upload failed, continuing with cache only', {
            setId,
            formatId,
            error: driveError,
          });
          // Drive failure is not fatal; we have cache
        }

        return {
          setId,
          formatId,
          status: 'success',
          attempts,
          durationMs: Date.now() - startTime,
          driveId,
          driveUrl,
          cacheKey,
        };
      } catch (error) {
        const isRetryable = this.isRetryableError(error);
        const isLastAttempt = attempts >= maxRetries + 1;

        if (isRetryable && !isLastAttempt) {
          const delay = Math.min(100 * Math.pow(2, attempts - 1), 5000);
          logger.warn('Format generation failed, retrying', {
            setId,
            formatId,
            attempt: attempts,
            delay,
            error: error instanceof Error ? error.message : String(error),
          });

          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }

        logger.error('Format generation failed permanently', {
          setId,
          formatId,
          attempts,
          error: error instanceof Error ? error.message : String(error),
        });

        return {
          setId,
          formatId,
          status: attempts > 1 ? 'retried' : 'failed',
          attempts,
          error: error instanceof Error ? error.message : String(error),
          durationMs: Date.now() - startTime,
        };
      }
    }

    // Should not reach here
    return {
      setId,
      formatId,
      status: 'failed',
      attempts,
      error: 'Unknown error',
      durationMs: Date.now() - startTime,
    };
  }

  /**
   * Upload all successful posters to Drive
   */
  private async uploadSuccessfulPosters(clientId: string, results: GenerationResult[]): Promise<void> {
    const successful = results.filter(r => r.status === 'success' && r.cacheKey && !r.driveId);

    const client = await prisma.client.findUnique({ where: { id: clientId } });
    if (!client) {
      logger.warn('Client not found for Drive upload', { clientId });
      return;
    }

    for (const result of successful) {
      try {
        const buffer = await cacheService.get(clientId, result.cacheKey!);
        if (!buffer) {
          logger.warn('Cache entry not found for upload', { cacheKey: result.cacheKey });
          continue;
        }

        const now = new Date();
        const folderPath = await driveService.generatedFolderPath(
          client,
          now.getFullYear().toString(),
          String(now.getMonth() + 1).padStart(2, '0'),
          result.setId,
        );

        const driveResult = await retryDrive(async () =>
          driveService.uploadPng(client, folderPath, `${result.formatId}.png`, buffer),
        );

        result.driveId = driveResult.fileId;
        result.driveUrl = driveResult.webContentLink;

        logger.info('Poster uploaded to Drive', {
          setId: result.setId,
          formatId: result.formatId,
          driveId: driveResult.fileId,
        });
      } catch (error) {
        logger.error('Failed to upload poster to Drive', {
          setId: result.setId,
          formatId: result.formatId,
          error,
        });
      }
    }
  }

  /**
   * Update job progress and store in memory + database
   */
  private async updateJobProgress(
    jobId: string,
    status: 'queued' | 'generating' | 'uploading' | 'complete' | 'failed' | 'cancelled',
    done: number,
    total: number,
    stats?: GenerationStats,
  ): Promise<void> {
    const progress: GenerationProgress = {
      jobId,
      status,
      progress: {
        done,
        total,
        failureCount: stats?.failed || 0,
        successCount: stats?.succeeded || 0,
      },
      stats: stats || {
        total,
        succeeded: done,
        failed: 0,
        skipped: 0,
        retried: 0,
        totalDurationMs: 0,
        successRate: done / total,
      },
      message: `${status}: ${done}/${total}`,
      timestamp: new Date(),
    };

    this.jobProgressMap.set(jobId, progress);

    // Persist progress to database
    await prisma.bulkGenerationJob.update({
      where: { id: jobId },
      data: {
        status,
        completedItems: done,
        totalItems: total,
      },
    }).catch(err => logger.warn('Failed to update job progress', { jobId, error: err }));
  }

  /**
   * Get current job progress from memory
   */
  getJobProgress(jobId: string): GenerationProgress | undefined {
    return this.jobProgressMap.get(jobId);
  }

  /**
   * Determine if error is retryable
   */
  private isRetryableError(error: unknown): boolean {
    if (error instanceof Error) {
      const msg = error.message.toLowerCase();
      return (
        msg.includes('timeout') ||
        msg.includes('econnreset') ||
        msg.includes('enotfound') ||
        msg.includes('429') ||
        msg.includes('503') ||
        msg.includes('502') ||
        msg.includes('temporary failure')
      );
    }
    return false;
  }

  /**
   * Calculate stats from results
   */
  private calculateStats(results: GenerationResult[]): GenerationStats {
    if (results.length === 0) {
      return {
        total: 0,
        succeeded: 0,
        failed: 0,
        skipped: 0,
        retried: 0,
        totalDurationMs: 0,
        successRate: 0,
      };
    }

    const succeeded = results.filter(r => r.status === 'success').length;
    const failed = results.filter(r => r.status === 'failed').length;
    const skipped = results.filter(r => r.status === 'skipped').length;
    const retried = results.filter(r => r.status === 'retried').length;
    const totalDurationMs = results.reduce((sum, r) => sum + r.durationMs, 0);

    return {
      total: results.length,
      succeeded,
      failed,
      skipped,
      retried,
      totalDurationMs,
      successRate: results.length > 0 ? succeeded / results.length : 0,
    };
  }

  /**
   * Cancel an ongoing generation job
   */
  async cancelJob(jobId: string, clientId: string): Promise<void> {
    logger.info('Generation job cancelled', { jobId, clientId });

    await auditLogger.logAction(AuditAction.GENERATION_CANCEL, {
      clientId,
      resourceType: 'BulkGenerationJob',
      resourceId: jobId,
    });

    // Update job status in database
    await prisma.bulkGenerationJob.update({
      where: { id: jobId },
      data: { status: 'cancelled' },
    }).catch(err => logger.warn('Failed to cancel job', { jobId, error: err }));

    this.jobProgressMap.delete(jobId);
    await this.updateJobProgress(jobId, 'cancelled', 0, 0);
  }

  /**
   * Resume a failed or paused job
   */
  async resumeJob(jobId: string): Promise<BulkGenerationJob | null> {
    const dbJob = await prisma.bulkGenerationJob.findUnique({ where: { id: jobId } });
    if (!dbJob || dbJob.status === 'complete') return null;

    logger.info('Resuming generation job', { jobId });

    // Mark as queued to retry
    await prisma.bulkGenerationJob.update({
      where: { id: jobId },
      data: { status: 'queued' },
    });

    return dbJob as any;
  }

  /**
   * Get job status
   */
  async getJobStatus(jobId: string): Promise<BulkGenerationJob | null> {
    const dbJob = await prisma.bulkGenerationJob.findUnique({ where: { id: jobId } });
    if (!dbJob) return null;

    const results = ((dbJob.parameters as any)?.results || []) as GenerationResult[];

    return {
      id: dbJob.id,
      clientId: dbJob.clientId,
      templateId: (dbJob.parameters as any)?.templateId || '',
      formatIds: (dbJob.parameters as any)?.formatIds || [],
      totalSets: dbJob.totalItems || 0,
      totalFormats: (dbJob.parameters as any)?.formatIds?.length || 0,
      status: dbJob.status as any,
      startedAt: dbJob.startedAt || new Date(),
      completedAt: dbJob.completedAt || undefined,
      results,
    };
  }
}

export const bulkGenerationService = new BulkGenerationService();
