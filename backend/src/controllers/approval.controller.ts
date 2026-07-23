import type { Request, Response } from 'express';
import { ApprovalWorkflowService } from '../services/approval-workflow.service.js';
import { notifyApprovalNeeded, notifyApprovalDecision } from '../services/notification.service.js';
import { logger } from '../lib/logger.js';

const approvalService = new ApprovalWorkflowService();

export async function getApprovalQueue(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const queue = await approvalService.getApprovalQueue(clientId);
    res.json({ success: true, data: queue });
  } catch (error: any) {
    logger.error('Error fetching approval queue', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function getApproval(req: Request, res: Response) {
  try {
    const { approvalId } = req.params;
    const approval = await approvalService.getApproval(approvalId);
    if (!approval) {
      res.status(404).json({ error: 'Approval not found' });
      return;
    }
    res.json({ success: true, data: approval });
  } catch (error: any) {
    logger.error('Error fetching approval', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function approveContent(req: Request, res: Response) {
  try {
    const { approvalId } = req.params;
    const { userId } = req.body;

    if (!userId) {
      res.status(400).json({ error: 'userId is required' });
      return;
    }

    const approval = await approvalService.approveContent(approvalId, userId);

    // Send notification with approval ID and poster ID
    await notifyApprovalDecision(approval.clientId, approvalId, approval.posterId, true);

    res.json({ success: true, data: approval });
  } catch (error: any) {
    logger.error('Error approving content', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function rejectContent(req: Request, res: Response) {
  try {
    const { approvalId } = req.params;
    const { userId, reason } = req.body;

    if (!userId || !reason) {
      res.status(400).json({ error: 'userId and reason are required' });
      return;
    }

    const approval = await approvalService.rejectContent(approvalId, userId, reason);

    // Send notification with approval ID and poster ID
    await notifyApprovalDecision(approval.clientId, approvalId, approval.posterId, false);

    res.json({ success: true, data: approval });
  } catch (error: any) {
    logger.error('Error rejecting content', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function addComment(req: Request, res: Response) {
  try {
    const { approvalId } = req.params;
    const { userId, comment, type } = req.body;

    if (!userId || !comment) {
      res.status(400).json({ error: 'userId and comment are required' });
      return;
    }

    const result = await approvalService.addComment(approvalId, userId, comment, type || 'feedback');
    res.json({ success: true, data: result });
  } catch (error: any) {
    logger.error('Error adding comment', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function publishContent(req: Request, res: Response) {
  try {
    const { approvalId } = req.params;
    const { userId, scheduledFor } = req.body;

    if (!userId) {
      res.status(400).json({ error: 'userId is required' });
      return;
    }

    const approval = await approvalService.publishContent(
      approvalId,
      userId,
      scheduledFor ? new Date(scheduledFor) : undefined,
    );
    res.json({ success: true, data: approval });
  } catch (error: any) {
    logger.error('Error publishing content', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function getApprovalHistory(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
    const history = await approvalService.getApprovalHistory(clientId, limit);
    res.json({ success: true, data: history });
  } catch (error: any) {
    logger.error('Error fetching approval history', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function getPendingCount(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const count = await approvalService.getPendingApprovalsCount(clientId);
    res.json({ success: true, data: { pendingCount: count } });
  } catch (error: any) {
    logger.error('Error getting pending count', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function reopenApproval(req: Request, res: Response) {
  try {
    const { approvalId } = req.params;
    const { userId } = req.body;

    if (!userId) {
      res.status(400).json({ error: 'userId is required' });
      return;
    }

    const approval = await approvalService.reopenForEditing(approvalId, userId);
    res.json({ success: true, data: approval });
  } catch (error: any) {
    logger.error('Error reopening approval', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function getApprovalContext(req: Request, res: Response) {
  try {
    const { approvalId } = req.params;
    const context = await approvalService.getApprovalContext(approvalId);
    res.json({ success: true, data: context });
  } catch (error: any) {
    logger.error('Error fetching approval context', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function getApprovalAnalytics(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const analytics = await approvalService.getApprovalAnalytics(clientId);
    res.json({ success: true, data: analytics });
  } catch (error: any) {
    logger.error('Error fetching approval analytics', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}
