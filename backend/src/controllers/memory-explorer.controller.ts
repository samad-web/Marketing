/**
 * Memory Explorer Controller — CRUD operations for brand memories
 * Allows viewing, updating, and managing learned brand patterns
 */
import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';
import { aiMemoryStore } from '../services/ai-memory-store.service.js';
import { memoryApprovalWorkflow } from '../services/memory-approval-workflow.service.js';
import { memoryVersioning } from '../services/memory-versioning.service.js';
import { promptOptimizer } from '../services/prompt-optimizer.service.js';

export const memoryExplorerRouter = Router();

// List all memories for a client
memoryExplorerRouter.get('/clients/:clientId/memories', async (req: Request, res: Response) => {
  try {
    const { clientId } = req.params;
    const { type, activeOnly = true, minConfidence = 0, limit = 100 } = req.query;

    logger.info('Listing memories', { clientId, type, activeOnly, limit });

    let query: any = { clientId };
    if (type) query.memoryType = type;
    if (activeOnly === true || activeOnly === 'true') query.isActive = true;

    const memories = await prisma.brandMemory.findMany({
      where: query,
      take: Math.min(Number(limit), 500),
      orderBy: { confidenceScore: 'desc' },
    });

    const filtered = memories.filter(
      m => {
        const conf = typeof m.confidenceScore === 'number' ? m.confidenceScore : (m.confidenceScore as any).toNumber?.() || 0;
        return conf >= Number(minConfidence);
      }
    );

    res.json({
      count: filtered.length,
      memories: filtered.map(m => {
        const conf = typeof m.confidenceScore === 'number' ? m.confidenceScore : (m.confidenceScore as any).toNumber?.() || 0;
        return {
          id: m.id,
          type: m.memoryType,
          value: m.value,
          confidence: conf,
          usageCount: m.usageCount,
          successCount: m.successCount,
          failureCount: m.failureCount,
          successRate: m.usageCount > 0 ? (m.successCount / m.usageCount) : 0,
          isActive: m.isActive,
          isPinned: m.isPinned,
          sourceType: m.sourceType,
          lastUsedAt: m.lastUsedAt,
        };
      }),
    });
  } catch (error) {
    logger.error('Error listing memories', { error });
    res.status(500).json({ error: 'Failed to list memories' });
  }
});

// Get memory statistics
memoryExplorerRouter.get('/clients/:clientId/memories/stats', async (req: Request, res: Response) => {
  try {
    const { clientId } = req.params;

    logger.info('Getting memory stats', { clientId });

    const stats = await aiMemoryStore.getMemoryStats(clientId);

    res.json({
      byType: stats.map(s => ({
        type: s.memoryType,
        count: s.count,
        avgConfidence: typeof s.avgConfidence === 'number' ? s.avgConfidence : (s.avgConfidence as any).toNumber?.() || 0,
        avgSuccessRate: typeof s.avgSuccessRate === 'number' ? s.avgSuccessRate : ((s as any).avgSuccessRate as any)?.toNumber?.() || 0,
      })),
    });
  } catch (error) {
    logger.error('Error getting memory stats', { error });
    res.status(500).json({ error: 'Failed to get stats' });
  }
});

// Get a specific memory
memoryExplorerRouter.get('/clients/:clientId/memories/:memoryId', async (req: Request, res: Response) => {
  try {
    const { clientId, memoryId } = req.params;

    const memory = await prisma.brandMemory.findUnique({
      where: { id: memoryId },
    });

    if (!memory || memory.clientId !== clientId) {
      return res.status(404).json({ error: 'Memory not found' });
    }

    const approvalStatus = await memoryApprovalWorkflow.getApprovalStatus(clientId, memoryId);

    res.json({
      id: memory.id,
      type: memory.memoryType,
      value: memory.value,
      confidence: typeof memory.confidenceScore === 'number' ? memory.confidenceScore : memory.confidenceScore.toNumber(),
      usageCount: memory.usageCount,
      successCount: memory.successCount,
      failureCount: memory.failureCount,
      successRate: memory.usageCount > 0 ? (memory.successCount / memory.usageCount) : 0,
      isActive: memory.isActive,
      isPinned: memory.isPinned,
      sourceType: memory.sourceType,
      discoveredAt: memory.discoveredAt,
      lastUsedAt: memory.lastUsedAt,
      approvalStatus,
    });
  } catch (error) {
    logger.error('Error getting memory', { error });
    res.status(500).json({ error: 'Failed to get memory' });
  }
});

// Update a memory (confidence, pinned status)
memoryExplorerRouter.patch('/clients/:clientId/memories/:memoryId', async (req: Request, res: Response) => {
  try {
    const { clientId, memoryId } = req.params;
    const { confidenceScore, isPinned, isActive } = req.body;

    const memory = await prisma.brandMemory.findUnique({
      where: { id: memoryId },
    });

    if (!memory || memory.clientId !== clientId) {
      return res.status(404).json({ error: 'Memory not found' });
    }

    const updated = await prisma.brandMemory.update({
      where: { id: memoryId },
      data: {
        ...(confidenceScore !== undefined && { confidenceScore }),
        ...(isPinned !== undefined && { isPinned }),
        ...(isActive !== undefined && { isActive }),
      },
    });

    logger.info('Memory updated', { clientId, memoryId });

    res.json({
      id: updated.id,
      type: updated.memoryType,
      value: updated.value,
      confidence: typeof updated.confidenceScore === 'number' ? updated.confidenceScore : updated.confidenceScore.toNumber(),
      isPinned: updated.isPinned,
      isActive: updated.isActive,
    });
  } catch (error) {
    logger.error('Error updating memory', { error });
    res.status(500).json({ error: 'Failed to update memory' });
  }
});

// Delete a memory
memoryExplorerRouter.delete('/clients/:clientId/memories/:memoryId', async (req: Request, res: Response) => {
  try {
    const { clientId, memoryId } = req.params;

    const memory = await prisma.brandMemory.findUnique({
      where: { id: memoryId },
    });

    if (!memory || memory.clientId !== clientId) {
      return res.status(404).json({ error: 'Memory not found' });
    }

    await prisma.brandMemory.delete({
      where: { id: memoryId },
    });

    logger.info('Memory deleted', { clientId, memoryId });

    res.json({ success: true, message: 'Memory deleted' });
  } catch (error) {
    logger.error('Error deleting memory', { error });
    res.status(500).json({ error: 'Failed to delete memory' });
  }
});

// Get pending approvals
memoryExplorerRouter.get('/clients/:clientId/approvals/pending', async (req: Request, res: Response) => {
  try {
    const { clientId } = req.params;
    const { limit = 50 } = req.query;

    const pending = await memoryApprovalWorkflow.getPendingApprovals(clientId, Number(limit));

    res.json({
      count: pending.length,
      approvals: pending,
    });
  } catch (error) {
    logger.error('Error getting pending approvals', { error });
    res.status(500).json({ error: 'Failed to get approvals' });
  }
});

// Approve a memory
memoryExplorerRouter.post('/clients/:clientId/approvals/:approvalId/approve', async (req: Request, res: Response) => {
  try {
    const { clientId, approvalId } = req.params;
    const { founderNotes, founderEmail } = req.body;

    const approved = await memoryApprovalWorkflow.approveMemory(
      clientId,
      approvalId,
      founderNotes,
      founderEmail,
    );

    logger.info('Memory approved via explorer', { clientId, approvalId });

    res.json({ success: true, approval: approved });
  } catch (error) {
    logger.error('Error approving memory', { error });
    res.status(500).json({ error: 'Failed to approve memory' });
  }
});

// Reject a memory
memoryExplorerRouter.post('/clients/:clientId/approvals/:approvalId/reject', async (req: Request, res: Response) => {
  try {
    const { clientId, approvalId } = req.params;
    const { reason, founderEmail } = req.body;

    const rejected = await memoryApprovalWorkflow.rejectMemory(clientId, approvalId, reason, founderEmail);

    logger.info('Memory rejected via explorer', { clientId, approvalId });

    res.json({ success: true, approval: rejected });
  } catch (error) {
    logger.error('Error rejecting memory', { error });
    res.status(500).json({ error: 'Failed to reject memory' });
  }
});

// Get snapshots
memoryExplorerRouter.get('/clients/:clientId/snapshots', async (req: Request, res: Response) => {
  try {
    const { clientId } = req.params;

    const snapshots = await memoryVersioning.listSnapshots(clientId);

    res.json({
      count: snapshots.length,
      snapshots: snapshots.map(s => ({
        id: s.id,
        version: s.versionNumber,
        name: s.name,
        description: s.description,
        memoryCount: s.snapshotData.memories.length,
        createdAt: s.createdAt,
        createdBy: s.createdBy,
      })),
    });
  } catch (error) {
    logger.error('Error getting snapshots', { error });
    res.status(500).json({ error: 'Failed to get snapshots' });
  }
});

// Create a snapshot
memoryExplorerRouter.post('/clients/:clientId/snapshots', async (req: Request, res: Response) => {
  try {
    const { clientId } = req.params;
    const { name, description, createdBy } = req.body;

    const snapshot = await memoryVersioning.createSnapshot(clientId, name, {
      description,
      createdBy,
    });

    logger.info('Snapshot created via explorer', { clientId, name });

    res.json({
      success: true,
      snapshot: {
        id: snapshot.id,
        version: snapshot.versionNumber,
        name: snapshot.name,
        memoryCount: snapshot.snapshotData.memories.length,
        createdAt: snapshot.createdAt,
      },
    });
  } catch (error) {
    logger.error('Error creating snapshot', { error });
    res.status(500).json({ error: 'Failed to create snapshot' });
  }
});

// Restore from snapshot
memoryExplorerRouter.post('/clients/:clientId/snapshots/:snapshotId/restore', async (req: Request, res: Response) => {
  try {
    const { clientId, snapshotId } = req.params;

    const result = await memoryVersioning.restoreSnapshot(clientId, snapshotId);

    if (!result.success) {
      return res.status(400).json({ error: result.message });
    }

    logger.info('Snapshot restored via explorer', { clientId, snapshotId });

    res.json({ success: true, message: result.message, restored: result.restored });
  } catch (error) {
    logger.error('Error restoring snapshot', { error });
    res.status(500).json({ error: 'Failed to restore snapshot' });
  }
});

// Get prompt optimization suggestions
memoryExplorerRouter.post('/clients/:clientId/prompts/optimize', async (req: Request, res: Response) => {
  try {
    const { clientId } = req.params;
    const { userPrompt, minConfidence = 0.6 } = req.body;

    const optimization = await promptOptimizer.optimizePrompt(clientId, userPrompt, {
      minConfidence,
      autoApply: false,
    });

    res.json({
      originalPrompt: optimization.originalPrompt,
      optimizedPrompt: optimization.optimizedPrompt,
      contextScore: optimization.contextScore,
      suggestions: optimization.enhancementsSuggested,
    });
  } catch (error) {
    logger.error('Error optimizing prompt', { error });
    res.status(500).json({ error: 'Failed to optimize prompt' });
  }
});

export default memoryExplorerRouter;
