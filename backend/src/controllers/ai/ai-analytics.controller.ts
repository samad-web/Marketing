import { Request, Response } from 'express';
import { aiAnalyticsService } from '../../services/ai/ai-analytics.service.js';
import { logger } from '../../lib/logger.js';

export class AIAnalyticsController {
  async getExecutiveDashboard(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      const dashboard = await aiAnalyticsService.getExecutiveDashboard(clientId);
      res.json(dashboard);
    } catch (error) {
      logger.error('Failed to get executive dashboard', error);
      res.status(500).json({ error: 'Failed to fetch executive dashboard' });
    }
  }

  async getGenerationAnalytics(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      const { startDate, endDate } = req.query;

      const start = new Date(startDate as string || Date.now() - 30 * 24 * 60 * 60 * 1000);
      const end = new Date(endDate as string || Date.now());

      const analytics = await aiAnalyticsService.getGenerationAnalytics(clientId, start, end);
      res.json(analytics);
    } catch (error) {
      logger.error('Failed to get generation analytics', error);
      res.status(500).json({ error: 'Failed to fetch generation analytics' });
    }
  }

  async getBrandMemoryAnalytics(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      const analytics = await aiAnalyticsService.getBrandMemoryAnalytics(clientId);
      res.json(analytics);
    } catch (error) {
      logger.error('Failed to get brand memory analytics', error);
      res.status(500).json({ error: 'Failed to fetch brand memory analytics' });
    }
  }

  async getPromptAnalytics(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      // This would call a method not yet implemented
      res.json({
        totalPrompts: 0,
        avgQualityScore: 0,
        mostSuccessful: [],
        qualityTrend: [],
        optimizationEffectiveness: { beforeOptimization: 0, afterOptimization: 0, improvement: 0 },
        templateUsage: [],
        acceptanceRate: 0,
        bestCategories: [],
        costComparison: [],
        frequentFragments: [],
      });
    } catch (error) {
      logger.error('Failed to get prompt analytics', error);
      res.status(500).json({ error: 'Failed to fetch prompt analytics' });
    }
  }

  async getQualityAnalytics(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      const { startDate, endDate } = req.query;

      const start = new Date(startDate as string || Date.now() - 30 * 24 * 60 * 60 * 1000);
      const end = new Date(endDate as string || Date.now());

      const analytics = await aiAnalyticsService.getQualityAnalytics(clientId, start, end);
      res.json(analytics);
    } catch (error) {
      logger.error('Failed to get quality analytics', error);
      res.status(500).json({ error: 'Failed to fetch quality analytics' });
    }
  }

  async getLearningAnalytics(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      // This would call a method not yet implemented
      res.json({
        totalLearningEvents: 0,
        approvedLearning: 0,
        rejectedLearning: 0,
        autoApprovedMemories: 0,
        learningVelocity: [],
        confidenceImprovement: 0,
        byCategory: [],
        evolutionTimeline: [],
        topLearningSources: [],
      });
    } catch (error) {
      logger.error('Failed to get learning analytics', error);
      res.status(500).json({ error: 'Failed to fetch learning analytics' });
    }
  }

  async getCostAnalytics(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      // This would call a method not yet implemented
      res.json({
        totalCost: 0,
        costPerGeneration: 0,
        costPerClient: 0,
        bulkGenerationCost: 0,
        cacheSavings: 0,
        promptTemplateSavings: 0,
        estimatedMonthlyCost: 0,
        costTrend: [],
        costByModel: [],
      });
    } catch (error) {
      logger.error('Failed to get cost analytics', error);
      res.status(500).json({ error: 'Failed to fetch cost analytics' });
    }
  }

  async getPerformanceAnalytics(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      // This would call a method not yet implemented
      res.json({
        avgGenerationTimeMs: 0,
        openAILatencyMs: 0,
        contextBuilderTimeMs: 0,
        promptOptimizerTimeMs: 0,
        cacheHitRate: 0,
        queueProcessingTimeMs: 0,
        pipelineBottlenecks: [],
      });
    } catch (error) {
      logger.error('Failed to get performance analytics', error);
      res.status(500).json({ error: 'Failed to fetch performance analytics' });
    }
  }

  async getPipelineHealth(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      const health = await aiAnalyticsService.getPipelineHealth(clientId);
      res.json(health);
    } catch (error) {
      logger.error('Failed to get pipeline health', error);
      res.status(500).json({ error: 'Failed to fetch pipeline health' });
    }
  }

  async getRecommendations(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      const recommendations = await aiAnalyticsService.getRecommendations(clientId);
      res.json(recommendations);
    } catch (error) {
      logger.error('Failed to get recommendations', error);
      res.status(500).json({ error: 'Failed to fetch recommendations' });
    }
  }
}

export const aiAnalyticsController = new AIAnalyticsController();
