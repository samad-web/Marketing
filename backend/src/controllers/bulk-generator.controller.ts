import type { Request, Response } from 'express';
import * as BulkService from '../services/bulk-generator.service.js';
import { logger } from '../lib/logger.js';
import { generateQueue } from '../lib/queue.js';

// Bulk Generation Jobs
export async function createBulkJob(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const { type, title, description, startDate, endDate, parameters } = req.body;
    const userId = req.user?.id;

    if (!type || !title || !parameters) {
      res.status(400).json({ error: 'type, title, and parameters are required' });
      return;
    }

    const job = await BulkService.createBulkJob(clientId, {
      type,
      title,
      description,
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
      parameters,
    }, userId);

    // Queue for processing
    await generateQueue.add(
      `bulk-${type}`,
      { clientId, templateId: parameters.templateId || '', formatIds: [], parameters },
      { jobId: job.id, attempts: 3, backoff: { type: 'exponential', delay: 2000 } }
    );

    logger.info('Bulk job queued', { jobId: job.id, type, clientId });
    res.json({ success: true, data: { ...job, queued: true } });
  } catch (error: any) {
    logger.error('Error creating bulk job', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function getBulkJob(req: Request, res: Response) {
  try {
    const { jobId } = req.params;
    const job = await BulkService.getBulkJob(jobId);

    if (!job) {
      res.status(404).json({ error: 'Job not found' });
      return;
    }

    res.json({ success: true, data: job });
  } catch (error: any) {
    logger.error('Error fetching bulk job', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function getBulkJobs(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const status = req.query.status as string | undefined;
    const jobs = await BulkService.getBulkJobs(clientId, status);
    res.json({ success: true, data: jobs });
  } catch (error: any) {
    logger.error('Error fetching bulk jobs', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function updateJobProgress(req: Request, res: Response) {
  try {
    const { jobId } = req.params;
    const { completedItems, totalItems, status } = req.body;

    if (completedItems === undefined || totalItems === undefined) {
      res.status(400).json({ error: 'completedItems and totalItems are required' });
      return;
    }

    const job = await BulkService.updateJobProgress(jobId, completedItems, totalItems, status);
    res.json({ success: true, data: job });
  } catch (error: any) {
    logger.error('Error updating job progress', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function markJobFailed(req: Request, res: Response) {
  try {
    const { jobId } = req.params;
    const { error } = req.body;

    if (!error) {
      res.status(400).json({ error: 'error message is required' });
      return;
    }

    const job = await BulkService.markJobFailed(jobId, error);
    res.json({ success: true, data: job });
  } catch (error: any) {
    logger.error('Error marking job as failed', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function markJobComplete(req: Request, res: Response) {
  try {
    const { jobId } = req.params;
    const job = await BulkService.markJobComplete(jobId);
    res.json({ success: true, data: job });
  } catch (error: any) {
    logger.error('Error marking job as complete', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function getPendingJobs(req: Request, res: Response) {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
    const jobs = await BulkService.getPendingJobs(limit);
    res.json({ success: true, data: jobs });
  } catch (error: any) {
    logger.error('Error fetching pending jobs', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

// Content Variations
export async function createVariation(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const { originalPosterId, ...variantData } = req.body;

    if (!originalPosterId) {
      res.status(400).json({ error: 'originalPosterId is required' });
      return;
    }

    const variation = await BulkService.createVariation(clientId, originalPosterId, variantData);
    res.json({ success: true, data: variation });
  } catch (error: any) {
    logger.error('Error creating content variation', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function getVariations(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const originalPosterId = req.query.originalPosterId as string | undefined;
    const variations = await BulkService.getVariations(clientId, originalPosterId);
    res.json({ success: true, data: variations });
  } catch (error: any) {
    logger.error('Error fetching content variations', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function updateVariationMetrics(req: Request, res: Response) {
  try {
    const { variationId } = req.params;
    const { metrics } = req.body;

    if (!metrics) {
      res.status(400).json({ error: 'metrics are required' });
      return;
    }

    const variation = await BulkService.updateVariationMetrics(variationId, metrics);
    res.json({ success: true, data: variation });
  } catch (error: any) {
    logger.error('Error updating variation metrics', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

// Analytics
export async function getGenerationStats(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const stats = await BulkService.getGenerationStats(clientId);
    res.json({ success: true, data: stats });
  } catch (error: any) {
    logger.error('Error fetching generation stats', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function resumeJob(req: Request, res: Response) {
  try {
    const { jobId } = req.params;
    const job = await BulkService.resumeJob(jobId);

    if (!job) {
      res.status(404).json({ error: 'Job not found or already complete' });
      return;
    }

    res.json({ success: true, data: { ...job, resumed: true } });
  } catch (error: any) {
    logger.error('Error resuming job', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function cancelJob(req: Request, res: Response) {
  try {
    const { jobId } = req.params;
    const { clientId } = req.body;

    if (!clientId) {
      res.status(400).json({ error: 'clientId is required' });
      return;
    }

    await BulkService.cancelJob(jobId, clientId);
    res.json({ success: true, data: { jobId, status: 'cancelled' } });
  } catch (error: any) {
    logger.error('Error cancelling job', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function getJobStatus(req: Request, res: Response) {
  try {
    const { jobId } = req.params;
    const job = await BulkService.getJobStatus(jobId);

    if (!job) {
      res.status(404).json({ error: 'Job not found' });
      return;
    }

    res.json({ success: true, data: job });
  } catch (error: any) {
    logger.error('Error fetching job status', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}
