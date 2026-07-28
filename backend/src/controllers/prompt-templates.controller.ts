/**
 * Prompt Templates Controller — Template library, cost estimation, and savings
 */
import type { Request, Response } from 'express';
import { promptTemplateLibrary } from '../services/prompt-template-library.service.js';
import { logger } from '../lib/logger.js';

export const promptTemplatesController = {
  /**
   * GET /api/prompts/:clientId/templates
   * Get all prompt templates for a client
   */
  async getTemplates(req: Request, res: Response) {
    try {
      const { clientId } = req.params;
      const { category } = req.query;

      const templates = await promptTemplateLibrary.getTemplates(
        clientId,
        category as string | undefined,
      );

      res.json(templates);
    } catch (error) {
      logger.error('Failed to get prompt templates', { error });
      res.status(500).json({ error: 'Failed to get templates' });
    }
  },

  /**
   * GET /api/prompts/:clientId/industry-templates/:industry
   * Get high-performing templates by industry
   */
  async getIndustryTemplates(req: Request, res: Response) {
    try {
      const { industry } = req.params;
      const templates = await promptTemplateLibrary.getIndustryTemplates(industry);
      res.json(templates);
    } catch (error) {
      logger.error('Failed to get industry templates', { error });
      res.status(500).json({ error: 'Failed to get templates' });
    }
  },

  /**
   * GET /api/prompts/:clientId/top
   * Get top performing templates
   */
  async getTopTemplates(req: Request, res: Response) {
    try {
      const { clientId } = req.params;
      const { limit = '10' } = req.query;

      const templates = await promptTemplateLibrary.getTopTemplates(clientId, Number(limit));

      res.json(templates);
    } catch (error) {
      logger.error('Failed to get top templates', { error });
      res.status(500).json({ error: 'Failed to get templates' });
    }
  },

  /**
   * POST /api/prompts/:clientId/templates
   * Create a new prompt template
   */
  async createTemplate(req: Request, res: Response) {
    try {
      const { clientId } = req.params;
      const { name, description, category, template, industry, tone, isPublic } = req.body;

      const created = await promptTemplateLibrary.createTemplate(clientId, {
        name,
        description,
        category,
        template,
        industry,
        tone,
        isPublic,
        createdBy: (req as any).user?.id,
      });

      res.status(201).json(created);
    } catch (error) {
      logger.error('Failed to create prompt template', { error });
      res.status(500).json({ error: 'Failed to create template' });
    }
  },

  /**
   * POST /api/prompts/:clientId/templates/:templateId/metrics
   * Update template with new success metrics
   */
  async updateMetrics(req: Request, res: Response) {
    try {
      const { clientId, templateId } = req.params;
      const { qualityScore, userFeedback } = req.body;

      await promptTemplateLibrary.updateTemplateMetrics(templateId, qualityScore, userFeedback);

      res.json({ success: true });
    } catch (error) {
      logger.error('Failed to update template metrics', { error });
      res.status(500).json({ error: 'Failed to update metrics' });
    }
  },

  /**
   * POST /api/prompts/:clientId/save-successful
   * Save a successful prompt as a template
   */
  async saveSuccessful(req: Request, res: Response) {
    try {
      const { clientId } = req.params;
      const { prompt, qualityScore, industry, userFeedback } = req.body;

      const templateId = await promptTemplateLibrary.saveSuccessfulPrompt(
        clientId,
        prompt,
        qualityScore,
        industry,
        userFeedback,
      );

      res.status(201).json({ templateId });
    } catch (error) {
      logger.error('Failed to save successful prompt', { error });
      res.status(500).json({ error: 'Failed to save prompt' });
    }
  },

  /**
   * POST /api/prompts/estimate-cost
   * Estimate cost for AI generation
   */
  async estimateCost(req: Request, res: Response) {
    try {
      const { prompt, imageCount = 1, model = 'dall-e-3' } = req.body;

      const estimate = await promptTemplateLibrary.estimateCost(prompt, imageCount, model);

      res.json(estimate);
    } catch (error) {
      logger.error('Failed to estimate cost', { error });
      res.status(500).json({ error: 'Failed to estimate cost' });
    }
  },

  /**
   * POST /api/prompts/:clientId/estimate-bulk-cost
   * Estimate cost for bulk generation
   */
  async estimateBulkCost(req: Request, res: Response) {
    try {
      const { clientId } = req.params;
      const { posterSetIds, formatIds, promptsPerSet = 1 } = req.body;

      const estimate = await promptTemplateLibrary.estimateBulkCost(
        clientId,
        posterSetIds,
        formatIds,
        promptsPerSet,
      );

      res.json(estimate);
    } catch (error) {
      logger.error('Failed to estimate bulk cost', { error });
      res.status(500).json({ error: 'Failed to estimate cost' });
    }
  },
};
