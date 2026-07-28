import { Request, Response } from 'express';
import { aiCopilotService } from '../../services/ai/ai-copilot.service.js';
import { logger } from '../../lib/logger.js';

export class AICopilotController {
  async processMessage(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      const { message } = req.body;

      if (!message) {
        res.status(400).json({ error: 'Message is required' });
        return;
      }

      const response = await aiCopilotService.processMessage(clientId, message);
      res.json(response);
    } catch (error) {
      logger.error('Failed to process copilot message', error);
      res.status(500).json({ error: 'Failed to process message' });
    }
  }

  async generateContent(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      const { type, prompt, style, length } = req.body;

      const generated = await aiCopilotService.generateContent(clientId, {
        type,
        prompt,
        style,
        length,
      });

      res.json({ generated });
    } catch (error) {
      logger.error('Failed to generate content', error);
      res.status(500).json({ error: 'Failed to generate content' });
    }
  }

  async analysePrompt(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      const { prompt } = req.body;

      const analysis = await aiCopilotService.analysePrompt(clientId, prompt);
      res.json(analysis);
    } catch (error) {
      logger.error('Failed to analyse prompt', error);
      res.status(500).json({ error: 'Failed to analyse prompt' });
    }
  }

  async checkBrandAlignment(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      const { content } = req.body;

      const alignment = await aiCopilotService.checkBrandAlignment(clientId, content);
      res.json(alignment);
    } catch (error) {
      logger.error('Failed to check brand alignment', error);
      res.status(500).json({ error: 'Failed to check brand alignment' });
    }
  }

  async improveContent(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;
      const { content, improvement } = req.body;

      const result = await aiCopilotService.improveContent(clientId, content, improvement);
      res.json(result);
    } catch (error) {
      logger.error('Failed to improve content', error);
      res.status(500).json({ error: 'Failed to improve content' });
    }
  }

  async getRecommendations(req: Request, res: Response): Promise<void> {
    try {
      const { clientId } = req.params;

      const recommendations = await aiCopilotService.getRecommendations(clientId);
      res.json({ recommendations });
    } catch (error) {
      logger.error('Failed to get recommendations', error);
      res.status(500).json({ error: 'Failed to get recommendations' });
    }
  }
}

export const aiCopilotController = new AICopilotController();
