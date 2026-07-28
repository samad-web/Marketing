/**
 * AI Memory Store — Persistent Brand Memory Layer
 * Stores and retrieves learned information about each client's brand
 */
import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';

export interface BrandMemory {
  id: string;
  clientId: string;
  memoryType: 'color' | 'font' | 'layout' | 'cta' | 'image_style' | 'prompt_fragment' | 'keyword' | 'writing_style';
  value: string;
  description?: string;
  confidenceScore: number; // 0-1
  usageCount: number;
  successCount: number;
  failureCount: number;
  sourceType: string;
  sourceId?: string;
  discoveredAt: Date;
  lastUsedAt?: Date;
  lastSuccessAt?: Date;
  isActive: boolean;
  isPinned: boolean;
}

export interface MemoryStats {
  memoryType: string;
  count: number;
  avgConfidence: number;
  avgSuccessRate: number; // successCount / (successCount + failureCount)
}

export class AIMemoryStore {
  /**
   * Record a new memory or update existing
   */
  async recordMemory(
    clientId: string,
    memoryType: BrandMemory['memoryType'],
    value: string,
    options?: {
      description?: string;
      sourceType?: string;
      sourceId?: string;
      confidenceScore?: number;
    },
  ): Promise<BrandMemory> {
    // Check if similar memory exists
    const existing = await prisma.brandMemory.findFirst({
      where: {
        clientId,
        memoryType,
        value,
        isActive: true,
      },
    });

    if (existing) {
      // Update usage
      const updated = await prisma.brandMemory.update({
        where: { id: existing.id },
        data: {
          usageCount: existing.usageCount + 1,
          lastUsedAt: new Date(),
          confidenceScore: Math.min(
            1.0,
            existing.confidenceScore.toNumber() + 0.05, // Slight boost on each use
          ),
        },
      });

      logger.info('Memory updated', {
        clientId,
        memoryType,
        value,
        newConfidence: updated.confidenceScore,
      });

      return this.formatMemory(updated);
    }

    // Create new memory
    const memory = await prisma.brandMemory.create({
      data: {
        clientId,
        memoryType,
        value,
        description: options?.description,
        sourceType: options?.sourceType || 'user_provided',
        sourceId: options?.sourceId,
        confidenceScore: options?.confidenceScore || 0.5,
      },
    });

    logger.info('Memory recorded', {
      clientId,
      memoryType,
      value,
    });

    return this.formatMemory(memory);
  }

  /**
   * Mark a memory as successfully used
   */
  async recordSuccess(clientId: string, memoryId: string): Promise<void> {
    const memory = await prisma.brandMemory.findUnique({ where: { id: memoryId } });
    if (!memory || memory.clientId !== clientId) return;

    await prisma.brandMemory.update({
      where: { id: memoryId },
      data: {
        successCount: memory.successCount + 1,
        lastSuccessAt: new Date(),
        confidenceScore: Math.min(1.0, memory.confidenceScore.toNumber() + 0.1),
      },
    });
  }

  /**
   * Mark a memory as failed/rejected
   */
  async recordFailure(clientId: string, memoryId: string): Promise<void> {
    const memory = await prisma.brandMemory.findUnique({ where: { id: memoryId } });
    if (!memory || memory.clientId !== clientId) return;

    const newFailCount = memory.failureCount + 1;
    const successRate = memory.successCount / (memory.successCount + newFailCount);

    // Lower confidence if too many failures
    const newConfidence = Math.max(
      0.1,
      memory.confidenceScore.toNumber() * (1 - (newFailCount * 0.05)),
    );

    await prisma.brandMemory.update({
      where: { id: memoryId },
      data: {
        failureCount: newFailCount,
        confidenceScore: newConfidence,
        isActive: successRate > 0.2, // Deactivate if <20% success rate
      },
    });
  }

  /**
   * Get all memories of a specific type for a client
   */
  async getMemoriesByType(
    clientId: string,
    memoryType: BrandMemory['memoryType'],
    options?: {
      activeOnly?: boolean;
      minConfidence?: number;
      limit?: number;
    },
  ): Promise<BrandMemory[]> {
    const memories = await prisma.brandMemory.findMany({
      where: {
        clientId,
        memoryType,
        ...(options?.activeOnly && { isActive: true }),
        ...(options?.minConfidence && {
          confidenceScore: { gte: options.minConfidence },
        }),
      },
      orderBy: [
        { isPinned: 'desc' },
        { confidenceScore: 'desc' },
        { usageCount: 'desc' },
      ],
      take: options?.limit || 50,
    });

    return memories.map((m: any) => this.formatMemory(m));
  }

  /**
   * Get top memories across all types (best learned values)
   */
  async getTopMemories(clientId: string, limit: number = 100): Promise<BrandMemory[]> {
    const memories = await prisma.brandMemory.findMany({
      where: {
        clientId,
        isActive: true,
        confidenceScore: { gte: 0.6 }, // Only high-confidence
      },
      orderBy: [
        { isPinned: 'desc' },
        { confidenceScore: 'desc' },
        { successCount: 'desc' },
      ],
      take: limit,
    });

    return memories.map((m: any) => this.formatMemory(m));
  }

  /**
   * Get memories by exact value (for context building)
   */
  async findMemoriesByValue(clientId: string, value: string): Promise<BrandMemory[]> {
    const memories = await prisma.brandMemory.findMany({
      where: {
        clientId,
        value,
        isActive: true,
      },
    });

    return memories.map((m: any) => this.formatMemory(m));
  }

  /**
   * Get statistics on memories
   */
  async getMemoryStats(clientId: string): Promise<MemoryStats[]> {
    const memories = await prisma.brandMemory.findMany({
      where: { clientId, isActive: true },
    });

    const statsByType = new Map<string, MemoryStats>();

    for (const memory of memories) {
      const existing = statsByType.get(memory.memoryType) || {
        memoryType: memory.memoryType,
        count: 0,
        avgConfidence: 0,
        avgSuccessRate: 0,
      };

      const total = memory.successCount + memory.failureCount || 1;
      const successRate = memory.successCount / total;

      statsByType.set(memory.memoryType, {
        ...existing,
        count: existing.count + 1,
        avgConfidence: (existing.avgConfidence + memory.confidenceScore.toNumber()) / 2,
        avgSuccessRate: (existing.avgSuccessRate + successRate) / 2,
      });
    }

    return Array.from(statsByType.values());
  }

  /**
   * Clear low-confidence memories (housekeeping)
   */
  async pruneLowConfidenceMemories(clientId: string, minConfidence: number = 0.2): Promise<number> {
    const result = await prisma.brandMemory.updateMany({
      where: {
        clientId,
        confidenceScore: { lt: minConfidence },
        isActive: true,
      },
      data: { isActive: false },
    });

    logger.info('Pruned low-confidence memories', {
      clientId,
      count: result.count,
    });

    return result.count;
  }

  /**
   * Private: Format database record to interface
   */
  private formatMemory(record: any): BrandMemory {
    return {
      id: record.id,
      clientId: record.clientId,
      memoryType: record.memoryType,
      value: record.value,
      description: record.description,
      confidenceScore: typeof record.confidenceScore === 'number'
        ? record.confidenceScore
        : record.confidenceScore.toNumber(),
      usageCount: record.usageCount,
      successCount: record.successCount,
      failureCount: record.failureCount,
      sourceType: record.sourceType,
      sourceId: record.sourceId,
      discoveredAt: record.discoveredAt,
      lastUsedAt: record.lastUsedAt,
      lastSuccessAt: record.lastSuccessAt,
      isActive: record.isActive,
      isPinned: record.isPinned,
    };
  }
}

export const aiMemoryStore = new AIMemoryStore();
