import { Request, Response } from 'express';
import { LearningEngineService, FeedbackSchema } from '../../services/ai/learning-engine.service.js';

const learningEngine = new LearningEngineService();

export const learningEngineController = {
  async recordFeedback(req: Request, res: Response) {
    try {
      const {
        posterId,
        clientId,
        rating,
        engagementMetrics,
        styleId,
        compositionId,
        promptKeywords,
        usedColors,
        industry,
        notes,
      } = req.body;

      if (!posterId || !clientId || !rating) {
        res.status(400).json({
          error: 'posterId, clientId, and rating are required',
        });
        return;
      }

      if (rating < 1 || rating > 5) {
        res.status(400).json({
          error: 'rating must be between 1 and 5',
        });
        return;
      }

      const feedback = {
        posterId,
        clientId,
        rating,
        engagementMetrics: engagementMetrics || {},
        styleId,
        compositionId,
        promptKeywords: promptKeywords || [],
        usedColors: usedColors || [],
        industry,
        notes,
      };

      // Validate feedback
      try {
        FeedbackSchema.parse(feedback);
      } catch (validationError: any) {
        res.status(400).json({
          error: 'Invalid feedback',
          details: validationError.errors,
        });
        return;
      }

      const result = await learningEngine.recordFeedback(feedback);

      res.json({
        success: true,
        feedbackId: result.feedbackId,
        message: 'Feedback recorded and learning insights generated',
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getStylePreferences(req: Request, res: Response) {
    try {
      const { clientId } = req.query;

      if (!clientId || typeof clientId !== 'string') {
        res.status(400).json({ error: 'clientId query parameter is required' });
        return;
      }

      const preferences = await learningEngine.getStylePreferences(clientId);

      res.json({
        success: true,
        clientId,
        preferences,
        message: `Found ${preferences.length} style preferences`,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getCompositionInsights(req: Request, res: Response) {
    try {
      const { clientId } = req.query;

      if (!clientId || typeof clientId !== 'string') {
        res.status(400).json({ error: 'clientId query parameter is required' });
        return;
      }

      const insights = await learningEngine.getCompositionInsights(clientId);

      res.json({
        success: true,
        clientId,
        insights,
        message: `Found ${insights.length} composition insights`,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getPromptPatterns(req: Request, res: Response) {
    try {
      const { clientId } = req.query;

      if (!clientId || typeof clientId !== 'string') {
        res.status(400).json({ error: 'clientId query parameter is required' });
        return;
      }

      const patterns = await learningEngine.getPromptPatterns(clientId);

      res.json({
        success: true,
        clientId,
        patterns,
        message: `Found ${patterns.length} prompt patterns`,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getColorPreferences(req: Request, res: Response) {
    try {
      const { clientId } = req.query;

      if (!clientId || typeof clientId !== 'string') {
        res.status(400).json({ error: 'clientId query parameter is required' });
        return;
      }

      const preferences = await learningEngine.getColorPreferences(clientId);

      res.json({
        success: true,
        clientId,
        preferences,
        message: `Found ${preferences.length} color preferences`,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getLatestInsights(req: Request, res: Response) {
    try {
      const { clientId, limit } = req.query;

      if (!clientId || typeof clientId !== 'string') {
        res.status(400).json({ error: 'clientId query parameter is required' });
        return;
      }

      const limitNum = limit ? Math.min(parseInt(limit as string), 50) : 10;
      const insights = await learningEngine.getLatestInsights(clientId, limitNum);

      res.json({
        success: true,
        clientId,
        insightCount: insights.length,
        insights,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getInsightsByType(req: Request, res: Response) {
    try {
      const { clientId, type } = req.query;

      if (!clientId || typeof clientId !== 'string') {
        res.status(400).json({ error: 'clientId query parameter is required' });
        return;
      }

      if (!type || typeof type !== 'string') {
        res.status(400).json({
          error: 'type query parameter is required (style-preference, composition-effectiveness, prompt-pattern, color-preference)',
        });
        return;
      }

      const validTypes = ['style-preference', 'composition-effectiveness', 'prompt-pattern', 'color-preference'];
      if (!validTypes.includes(type)) {
        res.status(400).json({
          error: `Invalid type. Must be one of: ${validTypes.join(', ')}`,
        });
        return;
      }

      const insights = await learningEngine.getInsightsByType(
        clientId,
        type as 'style-preference' | 'composition-effectiveness' | 'prompt-pattern' | 'color-preference',
      );

      res.json({
        success: true,
        clientId,
        type,
        insightCount: insights.length,
        insights,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getPerformanceTrends(req: Request, res: Response) {
    try {
      const { clientId } = req.query;

      if (!clientId || typeof clientId !== 'string') {
        res.status(400).json({ error: 'clientId query parameter is required' });
        return;
      }

      const trends = await learningEngine.getPerformanceTrends(clientId);

      res.json({
        success: true,
        clientId,
        trends,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },
};
