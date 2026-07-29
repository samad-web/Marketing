/**
 * Memory Approval Workflow — State machine for memory validation
 * Manages pending memories through approval process
 * Phase 4: Invalidates context cache on approval/rejection
 */
import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';
import { auditDetails } from '../lib/audit-details.js';
import { contextCache } from './context-cache.service.js';

export type MemoryApprovalState = 'pending' | 'approved' | 'rejected' | 'ignored';

export interface MemoryApprovalRequest {
  id: string;
  clientId: string;
  memoryId: string;
  memoryType: string;
  memoryValue: string;
  source: 'learning_engine' | 'user_feedback' | 'manual';
  suggestedConfidence: number;
  discoveredAt: Date;
  state: MemoryApprovalState;
  founderNotes?: string;
  approvedAt?: Date;
  approvedBy?: string;
}

export class MemoryApprovalWorkflow {
  /**
   * Submit memory for founder approval
   */
  async submitForApproval(
    clientId: string,
    memoryId: string,
    source: 'learning_engine' | 'user_feedback' | 'manual',
    suggestedConfidence?: number,
  ): Promise<MemoryApprovalRequest> {
    logger.info('Submitting memory for approval', { clientId, memoryId, source });

    const memory = await prisma.brandMemory.findUnique({
      where: { id: memoryId },
    });

    if (!memory || memory.clientId !== clientId) {
      throw new Error('Memory not found');
    }

    const approval = await prisma.auditEvent.create({
      data: {
        clientId,
        eventType: 'USER_ACTION',
        severity: 'info',
        entityType: 'MemoryApproval',
        entityId: memoryId,
        action: 'submitted',
        description: `Memory approval request for ${memory.memoryType}: ${memory.value}`,
        details: {
          memoryId,
          memoryType: memory.memoryType,
          memoryValue: memory.value,
          source,
          suggestedConfidence: suggestedConfidence || (typeof memory.confidenceScore === 'number' ? memory.confidenceScore : memory.confidenceScore.toNumber()),
          state: 'pending',
          discoveredAt: new Date(),
        } as any,
      },
    });

    logger.info('Memory submitted for approval', {
      clientId,
      memoryId,
      approvalId: approval.id,
    });

    return {
      id: approval.id,
      clientId,
      memoryId,
      memoryType: memory.memoryType,
      memoryValue: memory.value,
      source,
      suggestedConfidence: suggestedConfidence || memory.confidenceScore.toNumber ? memory.confidenceScore.toNumber() : (memory.confidenceScore as unknown as number),
      discoveredAt: approval.createdAt,
      state: 'pending',
    };
  }

  /**
   * Approve a pending memory (founder accepts it)
   */
  async approveMemory(
    clientId: string,
    approvalId: string,
    founderNotes?: string,
    founderEmail?: string,
  ): Promise<MemoryApprovalRequest> {
    logger.info('Approving memory', { clientId, approvalId, founderEmail });

    const approval = await prisma.auditEvent.findUnique({
      where: { id: approvalId },
    });

    if (!approval || approval.clientId !== clientId || approval.entityType !== 'MemoryApproval') {
      throw new Error('Approval request not found');
    }

    const details = auditDetails(approval.details);
    const memoryId = details.memoryId;

    // Activate/confirm the memory
    await prisma.brandMemory.update({
      where: { id: memoryId },
      data: {
        isActive: true,
        isPinned: true, // Founder-approved memories are pinned
      },
    });

    // Update approval status
    await prisma.auditEvent.update({
      where: { id: approvalId },
      data: {
        eventType: 'USER_ACTION',
        severity: 'info',
        action: 'approved',
        details: {
          ...details,
          state: 'approved',
          founderNotes,
          approvedAt: new Date(),
          approvedBy: founderEmail,
        } as any,
      },
    });

    logger.info('Memory approved', { clientId, memoryId });

    // Phase 4: Invalidate cache since memory status changed
    await contextCache.invalidateClient(clientId, 'memory_approved');

    return {
      id: approvalId,
      clientId,
      memoryId,
      memoryType: details.memoryType,
      memoryValue: details.memoryValue,
      source: details.source,
      suggestedConfidence: details.suggestedConfidence,
      discoveredAt: approval.createdAt,
      state: 'approved',
      founderNotes,
      approvedAt: new Date(),
      approvedBy: founderEmail,
    };
  }

  /**
   * Reject a pending memory (founder doesn't want it)
   */
  async rejectMemory(
    clientId: string,
    approvalId: string,
    reason?: string,
    founderEmail?: string,
  ): Promise<MemoryApprovalRequest> {
    logger.info('Rejecting memory', { clientId, approvalId, founderEmail });

    const approval = await prisma.auditEvent.findUnique({
      where: { id: approvalId },
    });

    if (!approval || approval.clientId !== clientId || approval.entityType !== 'MemoryApproval') {
      throw new Error('Approval request not found');
    }

    const details = auditDetails(approval.details);
    const memoryId = details.memoryId;

    // Deactivate the memory
    await prisma.brandMemory.update({
      where: { id: memoryId },
      data: {
        isActive: false,
      },
    });

    // Update approval status
    await prisma.auditEvent.update({
      where: { id: approvalId },
      data: {
        eventType: 'USER_ACTION',
        severity: 'warning',
        action: 'rejected',
        details: {
          ...details,
          state: 'rejected',
          reason,
          rejectedAt: new Date(),
          rejectedBy: founderEmail,
        } as any,
      },
    });

    logger.info('Memory rejected', { clientId, memoryId });

    // Phase 4: Invalidate cache since memory status changed
    await contextCache.invalidateClient(clientId, 'memory_rejected');

    return {
      id: approvalId,
      clientId,
      memoryId,
      memoryType: details.memoryType,
      memoryValue: details.memoryValue,
      source: details.source,
      suggestedConfidence: details.suggestedConfidence,
      discoveredAt: approval.createdAt,
      state: 'rejected',
      founderNotes: reason,
    };
  }

  /**
   * Ignore a memory (founder skips review, auto-activates after timeout)
   */
  async ignoreMemory(
    clientId: string,
    approvalId: string,
  ): Promise<MemoryApprovalRequest> {
    logger.info('Ignoring memory', { clientId, approvalId });

    const approval = await prisma.auditEvent.findUnique({
      where: { id: approvalId },
    });

    if (!approval || approval.clientId !== clientId) {
      throw new Error('Approval request not found');
    }

    const details = auditDetails(approval.details);

    // Update approval status
    await prisma.auditEvent.update({
      where: { id: approvalId },
      data: {
        eventType: 'SYSTEM_EVENT',
        action: 'ignored',
        details: {
          ...details,
          state: 'ignored',
          ignoredAt: new Date(),
        } as any,
      },
    });

    logger.info('Memory ignored', { clientId });

    return {
      id: approvalId,
      clientId,
      memoryId: details.memoryId,
      memoryType: details.memoryType,
      memoryValue: details.memoryValue,
      source: details.source,
      suggestedConfidence: details.suggestedConfidence,
      discoveredAt: approval.createdAt,
      state: 'ignored',
    };
  }

  /**
   * Get pending approvals for a client
   */
  async getPendingApprovals(clientId: string, limit: number = 50): Promise<MemoryApprovalRequest[]> {
    const events = await prisma.auditEvent.findMany({
      where: {
        clientId,
        entityType: 'MemoryApproval',
        action: 'submitted',
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return events.map(e => {
      const details = auditDetails(e.details);
      return {
        id: e.id,
        clientId,
        memoryId: details.memoryId,
        memoryType: details.memoryType,
        memoryValue: details.memoryValue,
        source: details.source,
        suggestedConfidence: details.suggestedConfidence,
        discoveredAt: e.createdAt,
        state: 'pending' as const,
      };
    });
  }

  /**
   * Get approval status for a specific memory
   */
  async getApprovalStatus(clientId: string, memoryId: string): Promise<MemoryApprovalRequest | null> {
    const event = await prisma.auditEvent.findFirst({
      where: {
        clientId,
        entityType: 'MemoryApproval',
        entityId: memoryId,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!event) return null;

    const details = auditDetails(event.details);
    return {
      id: event.id,
      clientId,
      memoryId: details.memoryId,
      memoryType: details.memoryType,
      memoryValue: details.memoryValue,
      source: details.source,
      suggestedConfidence: details.suggestedConfidence,
      discoveredAt: event.createdAt,
      state: details.state as MemoryApprovalState,
      founderNotes: details.founderNotes,
      approvedAt: details.approvedAt ? new Date(details.approvedAt) : undefined,
      approvedBy: details.approvedBy,
    };
  }

  /**
   * Get all approved memories for a client
   */
  async getApprovedMemories(clientId: string, limit: number = 100): Promise<MemoryApprovalRequest[]> {
    const events = await prisma.auditEvent.findMany({
      where: {
        clientId,
        entityType: 'MemoryApproval',
        action: 'approved',
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return events.map(e => {
      const details = auditDetails(e.details);
      return {
        id: e.id,
        clientId,
        memoryId: details.memoryId,
        memoryType: details.memoryType,
        memoryValue: details.memoryValue,
        source: details.source,
        suggestedConfidence: details.suggestedConfidence,
        discoveredAt: e.createdAt,
        state: 'approved' as const,
        founderNotes: details.founderNotes,
        approvedAt: details.approvedAt ? new Date(details.approvedAt) : undefined,
        approvedBy: details.approvedBy,
      };
    });
  }

  /**
   * Auto-approve memories after timeout (founder didn't reject)
   */
  async autoApproveIgnoredMemories(clientId: string, timeoutHours: number = 48): Promise<number> {
    const cutoffTime = new Date(Date.now() - timeoutHours * 60 * 60 * 1000);

    const ignoredEvents = await prisma.auditEvent.findMany({
      where: {
        clientId,
        entityType: 'MemoryApproval',
        action: 'submitted',
        createdAt: { lt: cutoffTime },
      },
    });

    let autoApproved = 0;

    for (const event of ignoredEvents) {
      const details = auditDetails(event.details);

      // Mark as auto-approved
      await prisma.auditEvent.update({
        where: { id: event.id },
        data: {
          eventType: 'SYSTEM_EVENT',
          action: 'auto-approved',
          details: {
            ...details,
            state: 'approved',
            autoApprovedAt: new Date(),
          } as any,
        },
      });

      // Activate the memory
      await prisma.brandMemory.update({
        where: { id: details.memoryId },
        data: { isActive: true },
      });

      autoApproved++;
    }

    logger.info('Auto-approved ignored memories', { clientId, count: autoApproved });
    return autoApproved;
  }
}

export const memoryApprovalWorkflow = new MemoryApprovalWorkflow();
