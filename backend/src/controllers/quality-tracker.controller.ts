/**
 * Quality Tracker Controller — Expose quality metrics, trends, and improvement recommendations
 */
import type { Request, Response } from 'express';
import { generationQualityTracker } from '../services/generation-quality-tracker.service.js';
import { logger } from '../lib/logger.js';

export const qualityTrackerController = {
  /**
   * GET /api/quality/:clientId/trends/:metric
   * Get quality trend for a metric
   */
  async getQualityTrend(req: Request, res: Response) {
    try {
      const { clientId, metric } = req.params;
      const { days = '30' } = req.query;

      const trend = await generationQualityTracker.getQualityTrend(
        clientId,
        metric as any,
        Number(days),
      );

      res.json(trend);
    } catch (error) {
      logger.error('Failed to get quality trend', { error });
      res.status(500).json({ error: 'Failed to get trend' });
    }
  },

  /**
   * GET /api/quality/:clientId/distribution
   * Get quality score distribution (excellent/good/fair/poor)
   */
  async getQualityDistribution(req: Request, res: Response) {
    try {
      const { clientId } = req.params;
      const { days = '30' } = req.query;

      const distribution = await generationQualityTracker.getQualityDistribution(
        clientId,
        Number(days),
      );

      res.json(distribution);
    } catch (error) {
      logger.error('Failed to get quality distribution', { error });
      res.status(500).json({ error: 'Failed to get distribution' });
    }
  },

  /**
   * GET /api/quality/:clientId/by-method
   * Get quality report by generation method
   */
  async getQualityByMethod(req: Request, res: Response) {
    try {
      const { clientId } = req.params;
      const { days = '30' } = req.query;

      const report = await generationQualityTracker.getQualityReportByMethod(
        clientId,
        Number(days),
      );

      res.json(report);
    } catch (error) {
      logger.error('Failed to get quality by method', { error });
      res.status(500).json({ error: 'Failed to get report' });
    }
  },

  /**
   * GET /api/quality/:clientId/lowest
   * Get lowest quality generations for improvement focus
   */
  async getLowestQuality(req: Request, res: Response) {
    try {
      const { clientId } = req.params;
      const { limit = '10' } = req.query;

      const lowest = await generationQualityTracker.getLowestQualityGenerations(
        clientId,
        Number(limit),
      );

      res.json(lowest);
    } catch (error) {
      logger.error('Failed to get lowest quality generations', { error });
      res.status(500).json({ error: 'Failed to get generations' });
    }
  },

  /**
   * GET /api/quality/:clientId/recommendations
   * Get quality improvement recommendations
   */
  async getRecommendations(req: Request, res: Response) {
    try {
      const { clientId } = req.params;

      const recommendations = await generationQualityTracker.getQualityImprovementRecommendations(
        clientId,
      );

      res.json({ recommendations });
    } catch (error) {
      logger.error('Failed to get quality recommendations', { error });
      res.status(500).json({ error: 'Failed to get recommendations' });
    }
  },

  /**
   * GET /api/quality/:clientId/report
   * Generate full quality improvement report
   */
  async generateReport(req: Request, res: Response) {
    try {
      const { clientId } = req.params;
      const { days = '30' } = req.query;

      const report = await generationQualityTracker.generateQualityReport(
        clientId,
        Number(days),
      );

      res.json(report);
    } catch (error) {
      logger.error('Failed to generate quality report', { error });
      res.status(500).json({ error: 'Failed to generate report' });
    }
  },

  /**
   * POST /api/quality/:clientId/record
   * Record quality metrics for a generation
   */
  async recordMetrics(req: Request, res: Response) {
    try {
      const { clientId } = req.params;
      const { posterSetId, metrics, metadata } = req.body;

      await generationQualityTracker.recordQualityMetrics(clientId, posterSetId, metrics, metadata);

      res.json({ success: true });
    } catch (error) {
      logger.error('Failed to record quality metrics', { error });
      res.status(500).json({ error: 'Failed to record metrics' });
    }
  },
};
