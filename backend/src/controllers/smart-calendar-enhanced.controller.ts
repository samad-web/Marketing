/**
 * Smart Calendar Enhanced Controller — AI recommendations, holidays, content gaps
 */
import type { Request, Response } from 'express';
import { smartCalendarEnhanced } from '../services/smart-calendar-enhanced.service.js';
import { logger } from '../lib/logger.js';

export const smartCalendarEnhancedController = {
  /**
   * GET /api/calendar/:clientId/optimal-times
   * Get AI-powered optimal posting times across platforms
   */
  async getOptimalTimes(req: Request, res: Response) {
    try {
      const { clientId } = req.params;
      const times = await smartCalendarEnhanced.getOptimalPostingTimes(clientId);
      res.json(times);
    } catch (error) {
      logger.error('Failed to get optimal posting times', { error });
      res.status(500).json({ error: 'Failed to get optimal times' });
    }
  },

  /**
   * GET /api/calendar/:clientId/holiday-suggestions
   * Get holiday content suggestions for upcoming holidays
   */
  async getHolidaySuggestions(req: Request, res: Response) {
    try {
      const { clientId } = req.params;
      const { monthsAhead = '3' } = req.query;

      const suggestions = await smartCalendarEnhanced.getHolidayContentSuggestions(
        clientId,
        Number(monthsAhead),
      );

      res.json(suggestions);
    } catch (error) {
      logger.error('Failed to get holiday suggestions', { error });
      res.status(500).json({ error: 'Failed to get suggestions' });
    }
  },

  /**
   * GET /api/calendar/:clientId/content-gaps
   * Analyze content gaps and get alerts
   */
  async analyzeContentGaps(req: Request, res: Response) {
    try {
      const { clientId } = req.params;
      const alerts = await smartCalendarEnhanced.analyzeContentGaps(clientId);
      res.json({ alerts });
    } catch (error) {
      logger.error('Failed to analyze content gaps', { error });
      res.status(500).json({ error: 'Failed to analyze gaps' });
    }
  },

  /**
   * POST /api/calendar/:clientId/optimize/:posterSetId
   * Optimize posting time for a specific poster and platform
   */
  async optimizeSchedule(req: Request, res: Response) {
    try {
      const { clientId, posterSetId } = req.params;
      const { platform = 'instagram' } = req.body;

      const optimization = await smartCalendarEnhanced.optimizeScheduleForPlatform(
        clientId,
        posterSetId,
        platform,
      );

      res.json(optimization);
    } catch (error) {
      logger.error('Failed to optimize schedule', { error });
      res.status(500).json({ error: 'Failed to optimize' });
    }
  },
};
