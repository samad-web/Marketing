/**
 * Job Queue Controller — Manage bulk generation jobs, progress tracking, recovery
 */
import type { Request, Response } from 'express';
import { jobQueueManager } from '../services/job-queue-manager.service.js';
import { logger } from '../lib/logger.js';

export const jobQueueController = {
  /**
   * GET /api/jobs/:clientId
   * Get all jobs for a client with optional status filter
   */
  async getClientJobs(req: Request, res: Response) {
    try {
      const { clientId } = req.params;
      const { status } = req.query;

      const jobs = await jobQueueManager.getClientJobs(
        clientId,
        status ? [status as any] : undefined,
      );

      res.json(jobs);
    } catch (error) {
      logger.error('Failed to get client jobs', { error });
      res.status(500).json({ error: 'Failed to get jobs' });
    }
  },

  /**
   * GET /api/jobs/:jobId
   * Get a specific job status
   */
  async getJob(req: Request, res: Response) {
    try {
      const { jobId } = req.params;
      const job = await jobQueueManager.getJob(jobId);

      if (!job) {
        return res.status(404).json({ error: 'Job not found' });
      }

      res.json(job);
    } catch (error) {
      logger.error('Failed to get job', { error });
      res.status(500).json({ error: 'Failed to get job' });
    }
  },

  /**
   * POST /api/jobs/:clientId
   * Create a new job
   */
  async createJob(req: Request, res: Response) {
    try {
      const { clientId } = req.params;
      const { type, metadata } = req.body;

      const jobId = await jobQueueManager.createJob(clientId, type, metadata);
      const job = await jobQueueManager.getJob(jobId);

      res.status(201).json(job);
    } catch (error) {
      logger.error('Failed to create job', { error });
      res.status(500).json({ error: 'Failed to create job' });
    }
  },

  /**
   * PATCH /api/jobs/:jobId/progress
   * Update job progress
   */
  async updateProgress(req: Request, res: Response) {
    try {
      const { jobId } = req.params;
      const { current, total, status } = req.body;

      await jobQueueManager.updateProgress(jobId, current, total, status);
      const job = await jobQueueManager.getJob(jobId);

      res.json(job);
    } catch (error) {
      logger.error('Failed to update job progress', { error });
      res.status(500).json({ error: 'Failed to update progress' });
    }
  },

  /**
   * POST /api/jobs/:jobId/pause
   * Pause a job
   */
  async pauseJob(req: Request, res: Response) {
    try {
      const { jobId } = req.params;

      await jobQueueManager.pauseJob(jobId);
      const job = await jobQueueManager.getJob(jobId);

      res.json(job);
    } catch (error) {
      logger.error('Failed to pause job', { error });
      res.status(500).json({ error: 'Failed to pause job' });
    }
  },

  /**
   * POST /api/jobs/:jobId/resume
   * Resume a paused job
   */
  async resumeJob(req: Request, res: Response) {
    try {
      const { jobId } = req.params;

      await jobQueueManager.resumeJob(jobId);
      const job = await jobQueueManager.getJob(jobId);

      res.json(job);
    } catch (error) {
      logger.error('Failed to resume job', { error });
      res.status(500).json({ error: 'Failed to resume job' });
    }
  },

  /**
   * POST /api/jobs/:jobId/cancel
   * Cancel a job
   */
  async cancelJob(req: Request, res: Response) {
    try {
      const { jobId } = req.params;

      await jobQueueManager.cancelJob(jobId);
      const job = await jobQueueManager.getJob(jobId);

      res.json(job);
    } catch (error) {
      logger.error('Failed to cancel job', { error });
      res.status(500).json({ error: 'Failed to cancel job' });
    }
  },

  /**
   * POST /api/jobs/:jobId/record-success
   * Record item success
   */
  async recordSuccess(req: Request, res: Response) {
    try {
      const { jobId } = req.params;

      await jobQueueManager.recordSuccess(jobId);
      res.json({ success: true });
    } catch (error) {
      logger.error('Failed to record success', { error });
      res.status(500).json({ error: 'Failed to record success' });
    }
  },

  /**
   * POST /api/jobs/:jobId/record-failure
   * Record item failure
   */
  async recordFailure(req: Request, res: Response) {
    try {
      const { jobId } = req.params;
      const { itemId, error } = req.body;

      await jobQueueManager.recordFailure(jobId, itemId, error);
      res.json({ success: true });
    } catch (error) {
      logger.error('Failed to record failure', { error });
      res.status(500).json({ error: 'Failed to record failure' });
    }
  },

  /**
   * GET /api/jobs/queue/length
   * Get current queue length
   */
  async getQueueLength(req: Request, res: Response) {
    try {
      const length = await jobQueueManager.getQueueLength();
      res.json({ queueLength: length });
    } catch (error) {
      logger.error('Failed to get queue length', { error });
      res.status(500).json({ error: 'Failed to get queue length' });
    }
  },

  /**
   * GET /api/jobs/:clientId/can-start/:maxConcurrent
   * Check if client can start another job
   */
  async canStartJob(req: Request, res: Response) {
    try {
      const { clientId, maxConcurrent = '3' } = req.params;

      const canStart = await jobQueueManager.canStartJob(clientId, Number(maxConcurrent));
      res.json({ canStart });
    } catch (error) {
      logger.error('Failed to check if job can start', { error });
      res.status(500).json({ error: 'Failed to check job start' });
    }
  },

  /**
   * POST /api/jobs/archive
   * Archive old completed jobs
   */
  async archiveOldJobs(req: Request, res: Response) {
    try {
      const { daysOld = 30 } = req.body;

      const count = await jobQueueManager.archiveOldJobs(daysOld);
      res.json({ archivedCount: count });
    } catch (error) {
      logger.error('Failed to archive old jobs', { error });
      res.status(500).json({ error: 'Failed to archive jobs' });
    }
  },
};
