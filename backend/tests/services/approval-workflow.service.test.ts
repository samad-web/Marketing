import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ApprovalWorkflowService, ApprovalStage } from '../../src/services/approval-workflow.service.js';
import { prisma } from '../../src/lib/prisma.js';
import { NotFoundError, ConflictError } from '../../src/lib/errors.js';

vi.mock('../../src/lib/prisma.js', async () => {
  const { createPrismaMock } = await import('../helpers/prisma-mock.js');
  return { prisma: createPrismaMock(), ensurePrismaConnected: vi.fn() };
});
vi.mock('../../src/lib/logger.js');
vi.mock('../../src/lib/audit-logger.js');
vi.mock('../../src/services/notification.service.js');

describe('ApprovalWorkflowService', () => {
  let service: ApprovalWorkflowService;

  beforeEach(() => {
    service = new ApprovalWorkflowService();
    vi.clearAllMocks();
  });

  describe('createApproval', () => {
    it('should create a new approval with pending status', async () => {
      const mockApproval = {
        id: 'approval-1',
        clientId: 'client-1',
        posterId: 'poster-1',
        status: 'pending',
        requiredApprovers: 1,
        approvalCount: 0,
        approverId: null,
        approvedAt: null,
        rejectedAt: null,
        rejectionReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (prisma.approval.create as any).mockResolvedValue(mockApproval);
      (prisma.poster.findUnique as any).mockResolvedValue({ id: 'poster-1', fileName: 'Test Poster' });

      const result = await service.createApproval('client-1', {
        posterId: 'poster-1',
        requiredApprovers: 1,
      });

      expect(result).toEqual(mockApproval);
      expect(prisma.approval.create).toHaveBeenCalledWith({
        data: {
          clientId: 'client-1',
          posterId: 'poster-1',
          requiredApprovers: 1,
          approvalCount: 0,
          status: 'pending',
        },
      });
    });

    it('should throw error if posterId not provided', async () => {
      await expect(service.createApproval('client-1', {})).rejects.toThrow('posterId or posterSetId is required');
    });

    it('should handle multi-approver setup', async () => {
      const mockApproval = {
        id: 'approval-1',
        clientId: 'client-1',
        posterId: 'poster-1',
        status: 'pending',
        requiredApprovers: 3,
        approvalCount: 0,
        approverId: null,
        approvedAt: null,
        rejectedAt: null,
        rejectionReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (prisma.approval.create as any).mockResolvedValue(mockApproval);
      (prisma.poster.findUnique as any).mockResolvedValue({ id: 'poster-1', fileName: 'Test Poster' });

      const result = await service.createApproval('client-1', {
        posterId: 'poster-1',
        requiredApprovers: 3,
        approvers: ['user-1', 'user-2', 'user-3'],
      });

      expect(result.requiredApprovers).toBe(3);
    });
  });

  describe('approveContent', () => {
    it('should approve content with single approver', async () => {
      const mockApproval = {
        id: 'approval-1',
        clientId: 'client-1',
        posterId: 'poster-1',
        status: 'pending',
        requiredApprovers: 1,
        approvalCount: 0,
        approverId: null,
        approvedAt: null,
        rejectedAt: null,
        rejectionReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const updatedApproval = {
        ...mockApproval,
        status: 'approved',
        approvalCount: 1,
        approverId: 'user-1',
        approvedAt: new Date(),
      };

      (prisma.approval.findUnique as any).mockResolvedValue(mockApproval);
      (prisma.approval.update as any).mockResolvedValue(updatedApproval);
      (prisma.poster.findUnique as any).mockResolvedValue({ id: 'poster-1', fileName: 'Test Poster' });

      const result = await service.approveContent('approval-1', 'user-1', 'looks good');

      expect(result.status).toBe('approved');
      expect(result.approverId).toBe('user-1');
      expect(prisma.approval.update).toHaveBeenCalledWith({
        where: { id: 'approval-1' },
        data: {
          status: 'approved',
          approverId: 'user-1',
          approvedAt: expect.any(Date),
          approvalCount: 1,
        },
      });
    });

    it('should handle multi-approver scenario (not all approved yet)', async () => {
      const mockApproval = {
        id: 'approval-1',
        clientId: 'client-1',
        posterId: 'poster-1',
        status: 'pending',
        requiredApprovers: 3,
        approvalCount: 0,
        approverId: null,
        approvedAt: null,
        rejectedAt: null,
        rejectionReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const updatedApproval = {
        ...mockApproval,
        status: 'pending', // Still pending, need more approvals
        approvalCount: 1,
        approverId: 'user-1',
        approvedAt: new Date(),
      };

      (prisma.approval.findUnique as any).mockResolvedValue(mockApproval);
      (prisma.approval.update as any).mockResolvedValue(updatedApproval);
      (prisma.poster.findUnique as any).mockResolvedValue({ id: 'poster-1', fileName: 'Test Poster' });

      const result = await service.approveContent('approval-1', 'user-1');

      expect(result.status).toBe('pending');
      expect(result.approvalCount).toBe(1);
    });

    it('should throw error if approval not pending', async () => {
      const mockApproval = {
        id: 'approval-1',
        clientId: 'client-1',
        posterId: 'poster-1',
        status: 'published',
        requiredApprovers: 1,
        approvalCount: 1,
        approverId: 'user-1',
        approvedAt: new Date(),
        rejectedAt: null,
        rejectionReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (prisma.approval.findUnique as any).mockResolvedValue(mockApproval);

      await expect(service.approveContent('approval-1', 'user-2')).rejects.toThrow(ConflictError);
    });

    it('should throw error if approval not found', async () => {
      (prisma.approval.findUnique as any).mockResolvedValue(null);

      await expect(service.approveContent('nonexistent', 'user-1')).rejects.toThrow(NotFoundError);
    });
  });

  describe('rejectContent', () => {
    it('should reject content with reason', async () => {
      const mockApproval = {
        id: 'approval-1',
        clientId: 'client-1',
        posterId: 'poster-1',
        status: 'pending',
        requiredApprovers: 1,
        approvalCount: 0,
        approverId: null,
        approvedAt: null,
        rejectedAt: null,
        rejectionReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const rejectedApproval = {
        ...mockApproval,
        status: 'rejected',
        approverId: 'user-1',
        rejectedAt: new Date(),
        rejectionReason: 'Image quality too low',
      };

      (prisma.approval.findUnique as any).mockResolvedValue(mockApproval);
      (prisma.approval.update as any).mockResolvedValue(rejectedApproval);
      (prisma.poster.findUnique as any).mockResolvedValue({ id: 'poster-1', fileName: 'Test Poster' });

      const result = await service.rejectContent('approval-1', 'user-1', 'Image quality too low');

      expect(result.status).toBe('rejected');
      expect(result.rejectionReason).toBe('Image quality too low');
      expect(prisma.approval.update).toHaveBeenCalledWith({
        where: { id: 'approval-1' },
        data: {
          status: 'rejected',
          approverId: 'user-1',
          rejectedAt: expect.any(Date),
          rejectionReason: 'Image quality too low',
        },
      });
    });

    it('should throw error if already rejected', async () => {
      const mockApproval = {
        id: 'approval-1',
        clientId: 'client-1',
        posterId: 'poster-1',
        status: 'rejected',
        requiredApprovers: 1,
        approvalCount: 0,
        approverId: 'user-1',
        approvedAt: null,
        rejectedAt: new Date(),
        rejectionReason: 'Bad design',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (prisma.approval.findUnique as any).mockResolvedValue(mockApproval);

      await expect(service.rejectContent('approval-1', 'user-2', 'Another reason')).rejects.toThrow(ConflictError);
    });
  });

  describe('reopenForEditing', () => {
    it('should reopen rejected approval for editing', async () => {
      const rejectedApproval = {
        id: 'approval-1',
        clientId: 'client-1',
        posterId: 'poster-1',
        status: 'rejected',
        requiredApprovers: 1,
        approvalCount: 0,
        approverId: 'user-1',
        approvedAt: null,
        rejectedAt: new Date(),
        rejectionReason: 'Bad design',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const reopenedApproval = {
        ...rejectedApproval,
        status: 'pending',
        approverId: null,
        approvedAt: null,
        rejectedAt: null,
        rejectionReason: null,
        approvalCount: 0,
      };

      (prisma.approval.findUnique as any).mockResolvedValue(rejectedApproval);
      (prisma.approval.update as any).mockResolvedValue(reopenedApproval);

      const result = await service.reopenForEditing('approval-1', 'user-2');

      expect(result.status).toBe('pending');
      expect(result.rejectionReason).toBeNull();
    });

    it('should throw error if not rejected', async () => {
      const pendingApproval = {
        id: 'approval-1',
        clientId: 'client-1',
        posterId: 'poster-1',
        status: 'pending',
        requiredApprovers: 1,
        approvalCount: 0,
        approverId: null,
        approvedAt: null,
        rejectedAt: null,
        rejectionReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (prisma.approval.findUnique as any).mockResolvedValue(pendingApproval);

      await expect(service.reopenForEditing('approval-1', 'user-1')).rejects.toThrow(ConflictError);
    });
  });

  describe('publishContent', () => {
    it('should publish approved content', async () => {
      const approvedApproval = {
        id: 'approval-1',
        clientId: 'client-1',
        posterId: 'poster-1',
        status: 'approved',
        requiredApprovers: 1,
        approvalCount: 1,
        approverId: 'user-1',
        approvedAt: new Date(),
        rejectedAt: null,
        rejectionReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const publishedApproval = {
        ...approvedApproval,
        status: 'published',
      };

      (prisma.approval.findUnique as any).mockResolvedValue(approvedApproval);
      (prisma.approval.update as any).mockResolvedValue(publishedApproval);
      (prisma.poster.findUnique as any).mockResolvedValue({ id: 'poster-1', fileName: 'Test Poster' });

      const result = await service.publishContent('approval-1', 'user-2');

      expect(result.status).toBe('published');
    });

    it('should throw error if not approved', async () => {
      const pendingApproval = {
        id: 'approval-1',
        clientId: 'client-1',
        posterId: 'poster-1',
        status: 'pending',
        requiredApprovers: 1,
        approvalCount: 0,
        approverId: null,
        approvedAt: null,
        rejectedAt: null,
        rejectionReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (prisma.approval.findUnique as any).mockResolvedValue(pendingApproval);

      await expect(service.publishContent('approval-1', 'user-1')).rejects.toThrow(ConflictError);
    });
  });

  describe('getApprovalAnalytics', () => {
    it('should calculate approval analytics', async () => {
      const now = new Date();
      const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

      const mockApprovals = [
        {
          id: 'approval-1',
          clientId: 'client-1',
          posterId: 'poster-1',
          status: 'published',
          requiredApprovers: 1,
          approvalCount: 1,
          approverId: 'user-1',
          approvedAt: now,
          rejectedAt: null,
          rejectionReason: null,
          createdAt: oneHourAgo,
          updatedAt: now,
        },
        {
          id: 'approval-2',
          clientId: 'client-1',
          posterId: 'poster-2',
          status: 'rejected',
          requiredApprovers: 1,
          approvalCount: 0,
          approverId: 'user-1',
          approvedAt: null,
          rejectedAt: now,
          rejectionReason: 'Bad design',
          createdAt: new Date(oneHourAgo),
          updatedAt: now,
        },
        {
          id: 'approval-3',
          clientId: 'client-1',
          posterId: 'poster-3',
          status: 'pending',
          requiredApprovers: 1,
          approvalCount: 0,
          approverId: null,
          approvedAt: null,
          rejectedAt: null,
          rejectionReason: null,
          createdAt: now,
          updatedAt: now,
        },
      ];

      (prisma.approval.findMany as any).mockResolvedValue(mockApprovals);

      const analytics = await service.getApprovalAnalytics('client-1');

      expect(analytics.totalApprovals).toBe(3);
      expect(analytics.publishedRate).toBe(33.33);
      expect(analytics.rejectionRate).toBe(33.33);
      expect(analytics.avgTimeToApproval).toBe(1);
    });
  });

  describe('getApprovalQueue', () => {
    it('should retrieve pending approvals', async () => {
      const mockApprovals = [
        {
          id: 'approval-1',
          clientId: 'client-1',
          posterId: 'poster-1',
          status: 'pending',
          requiredApprovers: 1,
          approvalCount: 0,
          approverId: null,
          approvedAt: null,
          rejectedAt: null,
          rejectionReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      (prisma.approval.findMany as any).mockResolvedValue(mockApprovals);

      const result = await service.getApprovalQueue('client-1');

      expect(result).toEqual(mockApprovals);
      expect(prisma.approval.findMany).toHaveBeenCalledWith({
        where: {
          clientId: 'client-1',
          status: 'pending',
        },
        orderBy: { createdAt: 'desc' },
      });
    });
  });

  describe('addComment', () => {
    it('should add comment to approval', async () => {
      const mockComment = {
        id: 'comment-1',
        approvalId: 'approval-1',
        userId: 'user-1',
        comment: 'Looks good!',
        type: 'feedback',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (prisma.auditCommentApproval.create as any).mockResolvedValue(mockComment);

      const result = await service.addComment('approval-1', 'user-1', 'Looks good!', 'feedback');

      expect(result).toEqual(mockComment);
      expect(prisma.auditCommentApproval.create).toHaveBeenCalledWith({
        data: {
          approvalId: 'approval-1',
          userId: 'user-1',
          comment: 'Looks good!',
          type: 'feedback',
        },
      });
    });
  });

  describe('getApprovalHistory', () => {
    it('should retrieve approval history with limit', async () => {
      const mockApprovals = [
        {
          id: 'approval-1',
          clientId: 'client-1',
          posterId: 'poster-1',
          status: 'published',
          requiredApprovers: 1,
          approvalCount: 1,
          approverId: 'user-1',
          approvedAt: new Date(),
          rejectedAt: null,
          rejectionReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      (prisma.approval.findMany as any).mockResolvedValue(mockApprovals);

      const result = await service.getApprovalHistory('client-1', 50);

      expect(result).toEqual(mockApprovals);
      expect(prisma.approval.findMany).toHaveBeenCalledWith({
        where: { clientId: 'client-1' },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });
    });
  });
});
