/**
 * Brand Memory Orchestrator Controller
 * Minimal endpoints for testing end-to-end flow
 */
import type { Request, Response } from 'express';
import { brandMemoryOrchestrator } from '../services/brand-memory-orchestrator.service.js';
import { logger } from '../lib/logger.js';

export const orchestratorController = {
  /**
   * POST /clients/:id/ai/generate-with-memory
   * Test endpoint: Generate using memory orchestration
   */
  async generateWithMemory(req: Request, res: Response) {
    try {
      const { clientId } = req.params;
      const { userPrompt, generationMode = 'ai', templateId, formats = [] } = req.body;

      if (!userPrompt) {
        return res.status(400).json({ error: 'userPrompt is required' });
      }

      const result = await brandMemoryOrchestrator.generateWithMemory({
        clientId,
        userPrompt,
        generationMode,
        templateId,
        formats,
      });

      res.json(result);
    } catch (error) {
      logger.error('Generation failed', { error });
      res.status(500).json({ error: 'Generation failed' });
    }
  },

  /**
   * POST /clients/:id/ai/generation/:contextId/outcome
   * Record generation outcome (for learning)
   */
  async recordOutcome(req: Request, res: Response) {
    try {
      const { clientId, contextId } = req.params;
      const { outcome, qualityScore } = req.body;

      if (!['approved', 'edited', 'regenerated', 'rejected'].includes(outcome)) {
        return res.status(400).json({ error: 'Invalid outcome' });
      }

      await brandMemoryOrchestrator.recordGenerationOutcome(
        clientId,
        contextId,
        outcome,
        qualityScore,
      );

      res.json({ success: true });
    } catch (error) {
      logger.error('Failed to record outcome', { error });
      res.status(500).json({ error: 'Failed to record outcome' });
    }
  },

  /**
   * GET /clients/:id/ai/orchestrator-status
   * Get orchestrator health and memory status
   */
  async getStatus(req: Request, res: Response) {
    try {
      const { clientId } = req.params;

      const status = await brandMemoryOrchestrator.getStatus(clientId);
      res.json(status);
    } catch (error) {
      logger.error('Failed to get status', { error });
      res.status(500).json({ error: 'Failed to get status' });
    }
  },
};
