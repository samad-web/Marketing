/**
 * Memory Versioning — Snapshot, restore, and track memory evolution
 * Enables rollback to previous brand memory states
 */
import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';
import { auditDetails } from '../lib/audit-details.js';

export interface MemorySnapshot {
  id: string;
  clientId: string;
  versionNumber: number;
  name: string;
  description?: string;
  snapshotData: {
    memories: Array<{
      id: string;
      memoryType: string;
      value: string;
      confidenceScore: number;
      usageCount: number;
    }>;
    brainState: {
      totalMemories: number;
      activeMemories: number;
      avgConfidence: number;
      successRate: number;
    };
  };
  createdAt: Date;
  createdBy?: string;
}

export class MemoryVersioningService {
  /**
   * Create a snapshot of current brand memories
   */
  async createSnapshot(
    clientId: string,
    name: string,
    options?: {
      description?: string;
      createdBy?: string;
    },
  ): Promise<MemorySnapshot> {
    logger.info('Creating memory snapshot', { clientId, name });

    // Collect all current memories
    const memories = await prisma.brandMemory.findMany({
      where: { clientId },
    });

    // Get brain state
    const brainState = await prisma.brainState.findUnique({
      where: { clientId },
    });

    // Get or create version number
    const lastEvent = await prisma.auditEvent.findFirst({
      where: {
        clientId,
        entityType: 'MemorySnapshot',
      },
      orderBy: { createdAt: 'desc' },
    });

    const versionNumber = (lastEvent ? auditDetails(lastEvent.details)?.versionNumber : 0) + 1;

    const snapshotData = {
      memories: memories.map(m => ({
        id: m.id,
        memoryType: m.memoryType,
        value: m.value,
        confidenceScore: typeof m.confidenceScore === 'number' ? m.confidenceScore : m.confidenceScore.toNumber(),
        usageCount: m.usageCount,
      })),
      brainState: {
        totalMemories: brainState?.totalMemories || 0,
        activeMemories: brainState?.activeMemories || 0,
        avgConfidence: brainState?.avgConfidence ? (typeof brainState.avgConfidence === 'number' ? brainState.avgConfidence : brainState.avgConfidence.toNumber()) : 0,
        successRate: brainState?.successRate ? (typeof brainState.successRate === 'number' ? brainState.successRate : brainState.successRate.toNumber()) : 0,
      },
    };

    // Store snapshot in audit
    const event = await prisma.auditEvent.create({
      data: {
        clientId,
        eventType: 'SYSTEM_EVENT',
        severity: 'info',
        entityType: 'MemorySnapshot',
        entityId: `snapshot-v${versionNumber}`,
        action: 'created',
        description: `Memory snapshot: ${name}`,
        details: {
          versionNumber,
          name,
          description: options?.description,
          totalMemories: memories.length,
          snapshotData,
        } as any,
        userId: options?.createdBy,
      },
    });

    logger.info('Snapshot created', {
      clientId,
      versionNumber,
      memoryCount: memories.length,
    });

    return {
      id: event.id,
      clientId,
      versionNumber,
      name,
      description: options?.description,
      snapshotData,
      createdAt: event.createdAt,
      createdBy: options?.createdBy,
    };
  }

  /**
   * List all snapshots for a client
   */
  async listSnapshots(clientId: string): Promise<MemorySnapshot[]> {
    const events = await prisma.auditEvent.findMany({
      where: {
        clientId,
        entityType: 'MemorySnapshot',
      },
      orderBy: { createdAt: 'desc' },
    });

    return events.map(e => {
      const details = auditDetails(e.details);
      return {
        id: e.id,
        clientId,
        versionNumber: details.versionNumber,
        name: details.name,
        description: details.description,
        snapshotData: details.snapshotData,
        createdAt: e.createdAt,
        createdBy: e.userId || undefined,
      };
    }) as MemorySnapshot[];
  }

  /**
   * Restore memories to a previous snapshot
   */
  async restoreSnapshot(clientId: string, snapshotId: string): Promise<{
    success: boolean;
    restored: number;
    message: string;
  }> {
    logger.info('Restoring from snapshot', { clientId, snapshotId });

    try {
      const event = await prisma.auditEvent.findUnique({
        where: { id: snapshotId },
      });

      if (!event || event.clientId !== clientId || event.entityType !== 'MemorySnapshot') {
        return { success: false, restored: 0, message: 'Snapshot not found' };
      }

      const details = auditDetails(event.details);
      const snapshotData = details.snapshotData;

      // Delete current memories
      const deleted = await prisma.brandMemory.deleteMany({
        where: { clientId },
      });

      // Restore from snapshot
      const restored = await prisma.brandMemory.createMany({
        data: snapshotData.memories.map((m: any) => ({
          clientId,
          memoryType: m.memoryType,
          value: m.value,
          confidenceScore: m.confidenceScore,
          usageCount: m.usageCount,
          sourceType: 'snapshot_restore',
          discoveredAt: new Date(),
        })),
        skipDuplicates: true,
      });

      // Update brain state
      if (snapshotData.brainState) {
        await prisma.brainState.upsert({
          where: { clientId },
          create: {
            clientId,
            totalMemories: snapshotData.brainState.totalMemories,
            activeMemories: snapshotData.brainState.activeMemories,
            avgConfidence: snapshotData.brainState.avgConfidence,
            successRate: snapshotData.brainState.successRate,
          },
          update: {
            totalMemories: snapshotData.brainState.totalMemories,
            activeMemories: snapshotData.brainState.activeMemories,
            avgConfidence: snapshotData.brainState.avgConfidence,
            successRate: snapshotData.brainState.successRate,
          },
        });
      }

      logger.info('Snapshot restored', {
        clientId,
        deleted: deleted.count,
        restored: restored.count,
      });

      return {
        success: true,
        restored: restored.count,
        message: `Restored ${restored.count} memories from snapshot`,
      };
    } catch (error) {
      logger.error('Failed to restore snapshot', { clientId, snapshotId, error });
      return { success: false, restored: 0, message: 'Restoration failed' };
    }
  }

  /**
   * Compare two snapshots
   */
  async compareSnapshots(
    clientId: string,
    snapshotId1: string,
    snapshotId2: string,
  ): Promise<{
    added: string[];
    removed: string[];
    changed: string[];
  }> {
    const event1 = await prisma.auditEvent.findUnique({
      where: { id: snapshotId1 },
    });
    const event2 = await prisma.auditEvent.findUnique({
      where: { id: snapshotId2 },
    });

    if (!event1 || !event2) {
      return { added: [], removed: [], changed: [] };
    }

    const data1 = auditDetails(event1.details).snapshotData;
    const data2 = auditDetails(event2.details).snapshotData;

    const set1 = new Map(data1.memories.map((m: any) => [`${m.memoryType}:${m.value}`, m]));
    const set2 = new Map(data2.memories.map((m: any) => [`${m.memoryType}:${m.value}`, m]));

    const added = Array.from(set2.keys()).filter(k => !set1.has(k));
    const removed = Array.from(set1.keys()).filter(k => !set2.has(k));
    const changed = Array.from(set1.keys())
      .filter(k => set2.has(k))
      .filter(k => {
        const m1 = set1.get(k) as any;
        const m2 = set2.get(k) as any;
        return m1.confidenceScore !== m2.confidenceScore || m1.usageCount !== m2.usageCount;
      });

    return { added, removed, changed } as {
      added: string[];
      removed: string[];
      changed: string[];
    };
  }

  /**
   * Get snapshot details
   */
  async getSnapshot(clientId: string, snapshotId: string): Promise<MemorySnapshot | null> {
    const event = await prisma.auditEvent.findUnique({
      where: { id: snapshotId },
    });

    if (!event || event.clientId !== clientId) {
      return null;
    }

    const details = auditDetails(event.details);
    return {
      id: event.id,
      clientId,
      versionNumber: details.versionNumber,
      name: details.name,
      description: details.description,
      snapshotData: details.snapshotData,
      createdAt: event.createdAt,
      createdBy: event.userId || undefined,
    };
  }

  /**
   * Delete old snapshots (housekeeping)
   */
  async cleanupOldSnapshots(clientId: string, keepLatest: number = 10): Promise<number> {
    const events = await prisma.auditEvent.findMany({
      where: {
        clientId,
        entityType: 'MemorySnapshot',
      },
      orderBy: { createdAt: 'desc' },
      skip: keepLatest,
    });

    const toDelete = events.map(e => e.id);

    const deleted = await prisma.auditEvent.deleteMany({
      where: {
        id: { in: toDelete },
      },
    });

    logger.info('Cleaned up old snapshots', {
      clientId,
      deleted: deleted.count,
    });

    return deleted.count;
  }
}

export const memoryVersioning = new MemoryVersioningService();
