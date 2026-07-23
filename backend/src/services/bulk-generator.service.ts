import { prisma } from '../lib/prisma.js';
import type { BulkGenerationJob } from '@prisma/client';
import { logger } from '../lib/logger.js';

export interface BulkGenerationInput {
  type: 'weekly' | 'monthly' | 'festival' | 'product' | 'variations';
  title: string;
  description?: string;
  startDate?: Date;
  endDate?: Date;
  parameters: Record<string, any>;
}

export async function createBulkJob(clientId: string, input: BulkGenerationInput, userId?: string): Promise<BulkGenerationJob> {
  const job = await prisma.bulkGenerationJob.create({
    data: {
      clientId,
      type: input.type,
      title: input.title,
      description: input.description,
      startDate: input.startDate,
      endDate: input.endDate,
      parameters: input.parameters,
      status: 'pending',
      createdBy: userId,
    },
  });

  logger.info('Bulk generation job created', { jobId: job.id, type: input.type, clientId });
  return job;
}

export async function getBulkJob(jobId: string): Promise<BulkGenerationJob | null> {
  return prisma.bulkGenerationJob.findUnique({
    where: { id: jobId },
    include: {
      generatedPosters: { include: { posters: true } },
    },
  });
}

export async function getBulkJobs(clientId: string, status?: string): Promise<BulkGenerationJob[]> {
  return prisma.bulkGenerationJob.findMany({
    where: { clientId, ...(status && { status }) },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
}

export async function updateJobProgress(jobId: string, completedItems: number, totalItems: number, status?: string): Promise<BulkGenerationJob> {
  const progress = Math.round((completedItems / totalItems) * 100);

  return prisma.bulkGenerationJob.update({
    where: { id: jobId },
    data: {
      completedItems,
      totalItems,
      progress,
      status: status || 'processing',
      ...(progress === 100 && { status: 'completed', completedAt: new Date() }),
    },
  });
}

export async function markJobFailed(jobId: string, error: string): Promise<BulkGenerationJob> {
  return prisma.bulkGenerationJob.update({
    where: { id: jobId },
    data: {
      status: 'failed',
      errorMessage: error,
      completedAt: new Date(),
    },
  });
}

export async function markJobComplete(jobId: string): Promise<BulkGenerationJob> {
  return prisma.bulkGenerationJob.update({
    where: { id: jobId },
    data: {
      status: 'completed',
      completedAt: new Date(),
    },
  });
}

// Get jobs in processing state (for queue workers)
export async function getPendingJobs(limit: number = 10): Promise<BulkGenerationJob[]> {
  return prisma.bulkGenerationJob.findMany({
    where: { status: { in: ['pending', 'processing'] } },
    orderBy: { createdAt: 'asc' },
    take: limit,
  });
}

// Content Variation Management
export async function createVariation(clientId: string, originalPosterId: string, variantData: any): Promise<any> {
  return prisma.contentVariation.create({
    data: {
      clientId,
      originalPosterId,
      variantType: variantData.type || 'caption',
      variantName: variantData.name || 'Variant',
      testName: variantData.testName,
      testGroup: variantData.testGroup,
    },
  });
}

export async function getVariations(clientId: string, originalPosterId?: string): Promise<any[]> {
  return prisma.contentVariation.findMany({
    where: { clientId, ...(originalPosterId && { originalPosterId }) },
    include: { originalPoster: true },
    orderBy: { createdAt: 'desc' },
  });
}

export async function updateVariationMetrics(variationId: string, metrics: any): Promise<any> {
  return prisma.contentVariation.update({
    where: { id: variationId },
    data: { metrics, updatedAt: new Date() },
  });
}

// Resume a paused or failed job
export async function resumeJob(jobId: string): Promise<BulkGenerationJob | null> {
  const job = await prisma.bulkGenerationJob.findUnique({ where: { id: jobId } });

  if (!job || job.status === 'completed') {
    return null;
  }

  logger.info('Resuming generation job', { jobId });

  return prisma.bulkGenerationJob.update({
    where: { id: jobId },
    data: {
      status: 'pending',
      completedAt: null,
    },
  });
}

// Cancel an ongoing job
export async function cancelJob(jobId: string, clientId: string): Promise<void> {
  logger.info('Cancelling generation job', { jobId, clientId });

  await prisma.bulkGenerationJob.update({
    where: { id: jobId },
    data: {
      status: 'cancelled',
      completedAt: new Date(),
    },
  });
}

// Get job status
export async function getJobStatus(jobId: string): Promise<BulkGenerationJob | null> {
  return prisma.bulkGenerationJob.findUnique({
    where: { id: jobId },
    include: {
      generatedPosters: { include: { posters: true } },
    },
  });
}

// Bulk operation helpers
export async function getGenerationStats(clientId: string): Promise<any> {
  const [totalJobs, pendingJobs, processingJobs, completedJobs, failedJobs, cancelledJobs] = await Promise.all([
    prisma.bulkGenerationJob.count({ where: { clientId } }),
    prisma.bulkGenerationJob.count({ where: { clientId, status: 'pending' } }),
    prisma.bulkGenerationJob.count({ where: { clientId, status: 'processing' } }),
    prisma.bulkGenerationJob.count({ where: { clientId, status: 'completed' } }),
    prisma.bulkGenerationJob.count({ where: { clientId, status: 'failed' } }),
    prisma.bulkGenerationJob.count({ where: { clientId, status: 'cancelled' } }),
  ]);

  return {
    total: totalJobs,
    pending: pendingJobs,
    processing: processingJobs,
    completed: completedJobs,
    failed: failedJobs,
    cancelled: cancelledJobs,
    successRate: totalJobs > 0 ? Math.round((completedJobs / totalJobs) * 100) : 0,
  };
}
