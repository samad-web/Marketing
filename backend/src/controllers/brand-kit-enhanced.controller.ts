/**
 * Brand Kit Enhanced Controller — Expose brand kit versioning, history, and validation
 */
import type { Request, Response } from 'express';
import { brandKitHistoryService } from '../services/brand-kit-history.service.js';
import { brandConsistencyValidator } from '../services/brand-consistency-validator.service.js';
import * as brandKitService from '../services/brand-kit.service.js';
import { logger } from '../lib/logger.js';

export const brandKitEnhancedController = {
  /**
   * GET /api/brand-kit/:clientId/history
   * Get audit trail for brand kit changes
   */
  async getHistory(req: Request, res: Response) {
    try {
      const { clientId } = req.params;
      const { entityType, entityId, days = 30 } = req.query;

      if (entityType && entityId) {
        const history = await brandKitHistoryService.getEntityHistory(
          clientId,
          entityType as any,
          entityId as string,
        );
        return res.json(history);
      }

      const startDate = new Date();
      startDate.setDate(startDate.getDate() - Number(days));

      const history = await brandKitHistoryService.getClientHistory(clientId, startDate);
      res.json(history);
    } catch (error) {
      logger.error('Failed to get brand kit history', { error });
      res.status(500).json({ error: 'Failed to get history' });
    }
  },

  /**
   * POST /api/brand-kit/:clientId/versions
   * Create a named version snapshot
   */
  async createVersion(req: Request, res: Response) {
    try {
      const { clientId } = req.params;
      const { name, description } = req.body;

      const version = await brandKitHistoryService.createVersion(clientId, name, {
        description,
        userId: (req as any).user?.id,
      });

      res.status(201).json(version);
    } catch (error) {
      logger.error('Failed to create brand kit version', { error });
      res.status(500).json({ error: 'Failed to create version' });
    }
  },

  /**
   * GET /api/brand-kit/:clientId/versions
   * List all version snapshots
   */
  async getVersions(req: Request, res: Response) {
    try {
      const { clientId } = req.params;
      const versions = await brandKitHistoryService.getVersions(clientId);
      res.json(versions);
    } catch (error) {
      logger.error('Failed to get brand kit versions', { error });
      res.status(500).json({ error: 'Failed to get versions' });
    }
  },

  /**
   * POST /api/brand-kit/:clientId/versions/:versionId/restore
   * Restore a previous version
   */
  async restoreVersion(req: Request, res: Response) {
    try {
      const { clientId, versionId } = req.params;
      const success = await brandKitHistoryService.restoreVersion(clientId, versionId);

      if (!success) {
        return res.status(404).json({ error: 'Version not found' });
      }

      res.json({ success: true, message: 'Version restored' });
    } catch (error) {
      logger.error('Failed to restore brand kit version', { error });
      res.status(500).json({ error: 'Failed to restore version' });
    }
  },

  /**
   * POST /api/brand-kit/:clientId/validate
   * Validate brand kit consistency
   */
  async validateBrandKit(req: Request, res: Response) {
    try {
      const { clientId } = req.params;
      const report = await brandConsistencyValidator.validateBrandKit(clientId);
      res.json(report);
    } catch (error) {
      logger.error('Failed to validate brand kit', { error });
      res.status(500).json({ error: 'Failed to validate' });
    }
  },

  /**
   * GET /api/brand-kit/:clientId/summary
   * Get full brand kit summary with history count
   */
  async getSummary(req: Request, res: Response) {
    try {
      const { clientId } = req.params;
      const summary = await brandKitService.getBrandKitSummary(clientId);
      const history = await brandKitHistoryService.getClientHistory(clientId);

      res.json({
        ...summary,
        historyCount: history.length,
        lastChanged: history[0]?.createdAt,
      });
    } catch (error) {
      logger.error('Failed to get brand kit summary', { error });
      res.status(500).json({ error: 'Failed to get summary' });
    }
  },
};
