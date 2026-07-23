import { prisma } from '../lib/prisma.js';
import type { Approval as PrismaApproval, User } from '@prisma/client';
import { logger } from '../lib/logger.js';
import { auditLogger, AuditAction } from '../lib/audit-logger.js';
import { NotFoundError, ConflictError } from '../lib/errors.js';
import { notifyApprovalNeeded, notifyApprovalDecision, notifyContentPublished } from './notification.service.js';

export enum ApprovalStage {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  PUBLISHED = 'published',
}

export interface ApprovalInput {
  posterId?: string;
  posterSetId?: string;
  requiredApprovers?: number;
  approvers?: string[];
  scheduledFor?: Date;
}

export interface ApprovalWorkflowContext {
  approvalId: string;
  clientId: string;
  posterId: string;
  currentStage: ApprovalStage;
  approverIds: string[];
  approvedCount: number;
  requiredApprovers: number;
  canPublish: boolean;
}

export interface ApprovalNotification {
  type: 'approval-requested' | 'approval-given' | 'approval-rejected' | 'ready-to-publish';
  recipients: string[];
  data: Record<string, any>;
}

export interface ApprovalAnalytics {
  totalApprovals: number;
  avgTimeToApproval: number;
  avgApprovalsPerUser: number;
  rejectionRate: number;
  publishedRate: number;
}

export class ApprovalWorkflowService {
  async createApproval(clientId: string, input: ApprovalInput): Promise<PrismaApproval> {
    const posterId = input.posterId || input.posterSetId;
    if (!posterId) throw new Error('posterId or posterSetId is required');

    const approval = await prisma.approval.create({
      data: {
        clientId,
        posterId,
        requiredApprovers: input.requiredApprovers || input.approvers?.length || 1,
        approvalCount: 0,
        status: 'pending',
      },
    });

    logger.info('Approval created', { approvalId: approval.id, posterId, requiredApprovers: approval.requiredApprovers });

    await auditLogger.logAction(AuditAction.APPROVAL_CREATED, {
      clientId,
      resourceType: 'Approval',
      resourceId: approval.id,
      metadata: { posterId, requiredApprovers: approval.requiredApprovers, scheduledFor: input.scheduledFor },
    });

    // Notify approvers
    try {
      const poster = await prisma.poster.findUnique({ where: { id: posterId } });
      if (poster) {
        await notifyApprovalNeeded(clientId, approval.id, poster.fileName || 'Poster');
      }
    } catch (error) {
      logger.warn('Failed to send approval notification', { approvalId: approval.id, error });
    }

    return approval;
  }

  async getApprovalQueue(clientId: string): Promise<PrismaApproval[]> {
    return prisma.approval.findMany({
      where: {
        clientId,
        status: 'pending',
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getApproval(approvalId: string): Promise<PrismaApproval | null> {
    return prisma.approval.findUnique({
      where: { id: approvalId },
    });
  }

  async approveContent(approvalId: string, userId: string, feedback?: string): Promise<PrismaApproval> {
    const approval = await prisma.approval.findUnique({
      where: { id: approvalId },
    });

    if (!approval) throw new NotFoundError('Approval', approvalId);
    if (approval.status !== 'pending') throw new ConflictError('Approval is not pending');

    // Increment approval count
    const newApprovalCount = approval.approvalCount + 1;
    const allApprovalsReceived = newApprovalCount >= approval.requiredApprovers;

    const updated = await prisma.approval.update({
      where: { id: approvalId },
      data: {
        status: allApprovalsReceived ? 'approved' : 'pending',
        approverId: userId,
        approvedAt: new Date(),
        approvalCount: newApprovalCount,
      },
    });

    logger.info('Content approved', {
      approvalId,
      approverId: userId,
      approvalCount: newApprovalCount,
      required: approval.requiredApprovers,
      allApproved: allApprovalsReceived,
    });

    await auditLogger.logAction(AuditAction.APPROVAL_APPROVED, {
      clientId: approval.clientId,
      userId,
      resourceType: 'Approval',
      resourceId: approvalId,
      metadata: { feedback, approvalCount: newApprovalCount, requiredApprovers: approval.requiredApprovers },
    });

    // Send notification
    try {
      const poster = await prisma.poster.findUnique({ where: { id: approval.posterId } });
      if (poster) {
        await notifyApprovalDecision(approval.clientId, approvalId, poster.fileName || 'Poster', true);
      }
    } catch (error) {
      logger.warn('Failed to send approval notification', { approvalId, error });
    }

    return updated;
  }

  async rejectContent(approvalId: string, userId: string, reason: string): Promise<PrismaApproval> {
    const approval = await prisma.approval.findUnique({
      where: { id: approvalId },
    });

    if (!approval) throw new NotFoundError('Approval', approvalId);
    if (approval.status !== 'pending' && approval.status !== 'approved') {
      throw new ConflictError('Cannot reject content that is already rejected or published');
    }

    const updated = await prisma.approval.update({
      where: { id: approvalId },
      data: {
        status: 'rejected',
        approverId: userId,
        rejectedAt: new Date(),
        rejectionReason: reason,
      },
    });

    logger.info('Content rejected', { approvalId, approverId: userId, reason });

    await auditLogger.logFailure(
      AuditAction.APPROVAL_REJECTED,
      {
        clientId: approval.clientId,
        userId,
        resourceType: 'Approval',
        resourceId: approvalId,
        metadata: { reason },
      },
      new Error('Approval rejected'),
    );

    // Send rejection notification
    try {
      const poster = await prisma.poster.findUnique({ where: { id: approval.posterId } });
      if (poster) {
        await notifyApprovalDecision(approval.clientId, approvalId, poster.fileName || 'Poster', false);
      }
    } catch (error) {
      logger.warn('Failed to send rejection notification', { approvalId, error });
    }

    return updated;
  }

  async reopenForEditing(approvalId: string, userId: string): Promise<PrismaApproval> {
    const approval = await prisma.approval.findUnique({
      where: { id: approvalId },
    });

    if (!approval) throw new NotFoundError('Approval', approvalId);
    if (approval.status !== 'rejected') {
      throw new ConflictError('Only rejected approvals can be reopened');
    }

    const updated = await prisma.approval.update({
      where: { id: approvalId },
      data: {
        status: 'pending',
        approverId: null,
        approvedAt: null,
        rejectedAt: null,
        rejectionReason: null,
        approvalCount: 0,
      },
    });

    logger.info('Approval reopened for editing', { approvalId, userId });

    await auditLogger.logAction(AuditAction.APPROVAL_CREATED, {
      clientId: approval.clientId,
      userId,
      resourceType: 'Approval',
      resourceId: approvalId,
      metadata: { action: 'reopened-for-editing' },
    });

    return updated;
  }

  async publishContent(approvalId: string, userId: string, scheduledFor?: Date): Promise<PrismaApproval> {
    const approval = await prisma.approval.findUnique({
      where: { id: approvalId },
    });

    if (!approval) throw new NotFoundError('Approval', approvalId);
    if (approval.status !== 'approved') throw new ConflictError('Approval must be approved before publishing');

    const publishTime = scheduledFor || new Date();

    const updated = await prisma.approval.update({
      where: { id: approvalId },
      data: {
        status: 'published',
        approverId: userId,
      },
    });

    logger.info('Content published', { approvalId, userId, scheduledFor: publishTime });

    await auditLogger.logAction(AuditAction.APPROVAL_PUBLISHED, {
      clientId: approval.clientId,
      userId,
      resourceType: 'Approval',
      resourceId: approvalId,
      metadata: { scheduledFor: publishTime },
    });

    // Send published notification
    try {
      const poster = await prisma.poster.findUnique({ where: { id: approval.posterId } });
      if (poster) {
        await notifyContentPublished(approval.clientId, poster.fileName || 'Poster');
      }
    } catch (error) {
      logger.warn('Failed to send published notification', { approvalId, error });
    }

    logger.info('Approval published event', { approvalId, posterId: approval.posterId, publishedAt: publishTime });

    return updated;
  }

  async addComment(approvalId: string, userId: string, comment: string, type: string = 'feedback'): Promise<any> {
    return prisma.auditCommentApproval.create({
      data: {
        approvalId,
        userId,
        comment,
        type,
      },
    });
  }

  async getApprovalHistory(clientId: string, limit: number = 50): Promise<PrismaApproval[]> {
    return prisma.approval.findMany({
      where: { clientId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  private async sendNotification(notification: ApprovalNotification): Promise<void> {
    logger.info('Sending approval notification', {
      type: notification.type,
      recipientCount: notification.recipients.length,
    });
  }

  async getPendingApprovalsCount(clientId: string): Promise<number> {
    return prisma.approval.count({
      where: { clientId, status: 'pending' },
    });
  }

  async getApprovalContext(approvalId: string): Promise<ApprovalWorkflowContext> {
    const approval = await prisma.approval.findUnique({
      where: { id: approvalId },
    });

    if (!approval) throw new NotFoundError('Approval', approvalId);

    return {
      approvalId: approval.id,
      clientId: approval.clientId,
      posterId: approval.posterId,
      currentStage: approval.status as ApprovalStage,
      approverIds: approval.approverId ? [approval.approverId] : [],
      approvedCount: approval.approvalCount,
      requiredApprovers: approval.requiredApprovers,
      canPublish: approval.status === 'approved',
    };
  }

  async getApprovalAnalytics(clientId: string): Promise<ApprovalAnalytics> {
    const approvals = await prisma.approval.findMany({
      where: { clientId },
    });

    const totalApprovals = approvals.length;
    const rejectedCount = approvals.filter(a => a.status === 'rejected').length;
    const publishedCount = approvals.filter(a => a.status === 'published').length;

    const approvalDurations = approvals
      .filter(a => a.approvedAt && a.createdAt)
      .map(a => (a.approvedAt!.getTime() - a.createdAt.getTime()) / (1000 * 60 * 60)); // hours

    const avgTimeToApproval = approvalDurations.length > 0
      ? approvalDurations.reduce((a, b) => a + b, 0) / approvalDurations.length
      : 0;

    const uniqueApprovers = new Set(
      approvals.filter(a => a.approverId).map(a => a.approverId)
    ).size;

    return {
      totalApprovals,
      avgTimeToApproval: Math.round(avgTimeToApproval * 100) / 100,
      avgApprovalsPerUser: uniqueApprovers > 0 ? Math.round((totalApprovals / uniqueApprovers) * 100) / 100 : 0,
      rejectionRate: totalApprovals > 0 ? Math.round((rejectedCount / totalApprovals) * 10000) / 100 : 0,
      publishedRate: totalApprovals > 0 ? Math.round((publishedCount / totalApprovals) * 10000) / 100 : 0,
    };
  }
}
