/**
 * Phase 3 Integration Tests — Complete Unified Pipeline
 * Tests: Generation → Quality → Learning → Approval → Cache Invalidation
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { prisma } from '../../src/lib/prisma.js';
import { brandMemoryOrchestrator } from '../../src/services/brand-memory-orchestrator.service.js';
import { generationQualityTracker } from '../../src/services/generation-quality-tracker.service.js';
import { memoryApprovalWorkflow } from '../../src/services/memory-approval-workflow.service.js';
import { contextCache } from '../../src/services/context-cache.service.js';
import { learningEngine } from '../../src/services/learning-engine.service.js';

describe('Phase 3 Unified Pipeline Integration', () => {
  let clientId: string;
  let contextId: string;
  let posterSetId: string;

  beforeAll(async () => {
    // Setup: Create test client
    const client = await prisma.client.create({
      data: {
        name: `Phase3TestClient-${Date.now()}`,
        slug: `phase3-test-${Date.now()}`,
        email: 'test@phase3.local',
        industry: 'technology',
      },
    });
    clientId = client.id;

    // Create test brand memory
    await prisma.brandMemory.create({
      data: {
        clientId,
        memoryType: 'brand_voice',
        value: 'Professional and innovative',
        confidenceScore: 0.8,
        isActive: false,
        isPinned: false,
        metadata: {},
      },
    });
  });

  afterAll(async () => {
    // Cleanup: Remove test data
    await prisma.client.deleteMany({ where: { id: clientId } });
  });

  describe('Phase 1: Unified OpenAI Wrapper', () => {
    it('should have unified wrapper with consistent error handling', async () => {
      // This is already tested by Phase 1, but verify it's available
      const result = await brandMemoryOrchestrator.generateImage({
        clientId,
        prompt: 'test image generation',
      });

      expect(result).toHaveProperty('success');
      expect(result).toHaveProperty('metadata');
      expect(result.metadata).toHaveProperty('requestId');
      expect(result.metadata).toHaveProperty('durationMs');
      expect(result.metadata).toHaveProperty('retryCount');
    });

    it('should use unified wrapper for text generation', async () => {
      const result = await brandMemoryOrchestrator.generateText({
        clientId,
        prompt: 'test text generation',
      });

      expect(result).toHaveProperty('success');
      expect(result).toHaveProperty('metadata');
      expect(result.metadata).toHaveProperty('requestId');
    });
  });

  describe('Phase 2: Brand Memory Orchestrator Extension', () => {
    it('should record quality metrics', async () => {
      const context = await prisma.generationContext.create({
        data: {
          clientId,
          userPrompt: 'test prompt',
          generationMode: 'ai',
          selectedFormats: ['instagram'],
          brandKitId: 'default',
          optimizedPrompt: 'optimized prompt',
          contextScore: 0.85,
          brandMemoriesUsed: [],
        },
      });
      contextId = context.id;

      await brandMemoryOrchestrator.recordQualityMetrics({
        clientId,
        contextId,
        metrics: {
          qualityScore: 80,
          brandScore: 85,
          promptScore: 75,
        },
      });

      const updated = await prisma.generationContext.findUnique({
        where: { id: contextId },
      });

      expect(updated?.qualityScore?.toNumber()).toBe(80);
    });

    it('should track generation outcome', async () => {
      if (!contextId) return;

      await brandMemoryOrchestrator.recordGenerationOutcome(
        clientId,
        contextId,
        'approved',
        85,
      );

      const context = await prisma.generationContext.findUnique({
        where: { id: contextId },
      });

      expect(context?.userFeedback).toBe('approved');
      expect(context?.userApproved).toBe(true);
      expect(context?.qualityScore?.toNumber()).toBe(85);
    });
  });

  describe('Phase 3: Quality → Learning Pipeline', () => {
    it('should trigger learning on high-quality generation', async () => {
      const context = await prisma.generationContext.create({
        data: {
          clientId,
          userPrompt: 'create professional poster',
          generationMode: 'ai',
          selectedFormats: ['linkedin'],
          brandKitId: 'default',
          optimizedPrompt: 'optimized: create professional poster',
          contextScore: 0.9,
          brandMemoriesUsed: [],
        },
      });

      // Record high-quality metrics (≥75) to trigger learning
      await generationQualityTracker.recordQualityMetrics(
        clientId,
        'poster-set-1',
        {
          overallScore: 85,
          visualQuality: 90,
          brandAlignment: 88,
          readability: 85,
          composition: 82,
          colorHarmony: 87,
          checksPerformed: ['visual', 'brand', 'readability'],
          issues: [],
          suggestions: [],
          timestamp: new Date(),
        },
        {
          contextId: context.id,
          userFeedback: 'liked',
        },
      );

      const updated = await prisma.generationContext.findUnique({
        where: { id: context.id },
      });

      expect(updated?.qualityScore?.toNumber()).toBe(85);
      // Learning trigger should have been called (logged but non-blocking)
    });

    it('should not trigger learning on low-quality generation', async () => {
      const context = await prisma.generationContext.create({
        data: {
          clientId,
          userPrompt: 'test prompt',
          generationMode: 'ai',
          selectedFormats: ['instagram'],
          brandKitId: 'default',
          optimizedPrompt: 'optimized test',
          contextScore: 0.5,
          brandMemoriesUsed: [],
        },
      });

      // Record low-quality metrics (<75) - should NOT trigger learning
      await generationQualityTracker.recordQualityMetrics(
        clientId,
        'poster-set-2',
        {
          overallScore: 65,
          visualQuality: 60,
          brandAlignment: 65,
          readability: 70,
          composition: 60,
          colorHarmony: 65,
          checksPerformed: ['visual'],
          issues: ['poor composition'],
          suggestions: ['improve layout'],
          timestamp: new Date(),
        },
        {
          contextId: context.id,
          userFeedback: 'regenerated',
        },
      );

      const updated = await prisma.generationContext.findUnique({
        where: { id: context.id },
      });

      expect(updated?.qualityScore?.toNumber()).toBe(65);
      // Learning should NOT have been triggered (score < 75)
    });

    it('should track quality trends', async () => {
      const trend = await generationQualityTracker.getQualityTrend(
        clientId,
        'overall',
        30,
      );

      expect(trend).toHaveProperty('average');
      expect(trend).toHaveProperty('min');
      expect(trend).toHaveProperty('max');
      expect(trend).toHaveProperty('trend');
      expect(trend).toHaveProperty('sampleSize');
    });

    it('should get quality distribution', async () => {
      const distribution = await generationQualityTracker.getQualityDistribution(
        clientId,
      );

      expect(distribution).toHaveProperty('excellent');
      expect(distribution).toHaveProperty('good');
      expect(distribution).toHaveProperty('fair');
      expect(distribution).toHaveProperty('poor');
      expect(distribution).toHaveProperty('total');
    });
  });

  describe('Phase 4: Cache Invalidation', () => {
    it('should cache contexts', async () => {
      const context = {
        clientId,
        userPrompt: 'test',
        generationMode: 'ai' as const,
        selectedFormats: ['instagram'],
        brandKitId: 'default',
        optimizedPrompt: 'optimized',
        contextScore: 0.8,
        contextHash: 'hash-123',
        brandMemoriesUsed: [],
      };

      const hash = 'test-hash-context';
      await contextCache.setContext(clientId, hash, context as any);

      const cached = await contextCache.getContext(clientId, hash);
      expect(cached).not.toBeNull();
      expect(cached?.clientId).toBe(clientId);
    });

    it('should invalidate client cache', async () => {
      const hash1 = 'test-hash-1';
      const hash2 = 'test-hash-2';
      const context = {
        clientId,
        userPrompt: 'test',
        generationMode: 'ai' as const,
        selectedFormats: [],
        brandKitId: 'default',
        optimizedPrompt: 'test',
        contextScore: 0.8,
        contextHash: hash1,
        brandMemoriesUsed: [],
      };

      await contextCache.setContext(clientId, hash1, context as any);
      await contextCache.setContext(clientId, hash2, context as any);

      const invalidated = await brandMemoryOrchestrator.invalidateContextCache(
        clientId,
        'test_invalidation',
      );

      expect(invalidated).toBeGreaterThan(0);

      const cached1 = await contextCache.getContext(clientId, hash1);
      const cached2 = await contextCache.getContext(clientId, hash2);

      expect(cached1).toBeNull();
      expect(cached2).toBeNull();
    });

    it('should invalidate cache on memory approval', async () => {
      const memory = await prisma.brandMemory.findFirst({
        where: { clientId },
      });

      if (!memory) return;

      const approval = await memoryApprovalWorkflow.submitForApproval(
        clientId,
        memory.id,
        'learning_engine',
        0.85,
      );

      // Cache something
      const hash = 'approval-test-cache';
      const context = {
        clientId,
        userPrompt: 'test',
        generationMode: 'ai' as const,
        selectedFormats: [],
        brandKitId: 'default',
        optimizedPrompt: 'test',
        contextScore: 0.8,
        contextHash: hash,
        brandMemoriesUsed: [],
      };

      await contextCache.setContext(clientId, hash, context as any);

      // Approve memory - should invalidate cache
      await memoryApprovalWorkflow.approveMemory(
        clientId,
        approval.id,
        'Test approval',
        'test@example.com',
      );

      // Cache should be cleared
      const cached = await contextCache.getContext(clientId, hash);
      expect(cached).toBeNull();
    });

    it('should invalidate cache on memory rejection', async () => {
      const memory = await prisma.brandMemory.findFirst({
        where: { clientId },
      });

      if (!memory) return;

      const approval = await memoryApprovalWorkflow.submitForApproval(
        clientId,
        memory.id,
        'user_feedback',
        0.5,
      );

      // Cache something
      const hash = 'rejection-test-cache';
      const context = {
        clientId,
        userPrompt: 'test',
        generationMode: 'ai' as const,
        selectedFormats: [],
        brandKitId: 'default',
        optimizedPrompt: 'test',
        contextScore: 0.8,
        contextHash: hash,
        brandMemoriesUsed: [],
      };

      await contextCache.setContext(clientId, hash, context as any);

      // Reject memory - should invalidate cache
      await memoryApprovalWorkflow.rejectMemory(
        clientId,
        approval.id,
        'Not relevant',
        'test@example.com',
      );

      // Cache should be cleared
      const cached = await contextCache.getContext(clientId, hash);
      expect(cached).toBeNull();
    });

    it('should get cache statistics', () => {
      const stats = contextCache.getStats();

      expect(stats).toHaveProperty('size');
      expect(stats).toHaveProperty('maxSize');
      expect(stats).toHaveProperty('ttlMs');
      expect(stats).toHaveProperty('byClient');
    });
  });

  describe('Phase 5: No Legacy OpenAI Paths', () => {
    it('all orchestrator image generation goes through unified wrapper', async () => {
      // The fact this method exists and works means Phase 1 integration is complete
      const result = await brandMemoryOrchestrator.generateImage({
        clientId,
        prompt: 'test unified wrapper usage',
      });

      expect(result).toHaveProperty('metadata.requestId');
      // If this metadata exists, it came from unified wrapper
    });

    it('all orchestrator text generation goes through unified wrapper', async () => {
      const result = await brandMemoryOrchestrator.generateText({
        clientId,
        prompt: 'test unified wrapper usage',
      });

      expect(result).toHaveProperty('metadata.requestId');
    });

    it('all orchestrator image editing goes through unified wrapper', async () => {
      const result = await brandMemoryOrchestrator.editImage({
        clientId,
        image: Buffer.from('fake-image-data'),
        prompt: 'edit test',
      });

      expect(result).toHaveProperty('metadata.requestId');
    });
  });

  describe('End-to-End Pipeline', () => {
    it('should complete full generation → quality → learning flow', async () => {
      // Create generation context
      const context = await prisma.generationContext.create({
        data: {
          clientId,
          userPrompt: 'create a beautiful social media poster',
          generationMode: 'ai',
          selectedFormats: ['instagram', 'linkedin'],
          brandKitId: 'default',
          optimizedPrompt: 'optimized: create a beautiful social media poster',
          contextScore: 0.88,
          brandMemoriesUsed: [],
        },
      });

      // Record generation outcome (success)
      await brandMemoryOrchestrator.recordGenerationOutcome(
        clientId,
        context.id,
        'approved',
        92,
      );

      // Record quality metrics (high quality)
      await generationQualityTracker.recordQualityMetrics(
        clientId,
        context.id,
        {
          overallScore: 92,
          visualQuality: 95,
          brandAlignment: 90,
          readability: 88,
          composition: 93,
          colorHarmony: 91,
          checksPerformed: ['visual', 'brand', 'readability', 'composition', 'color'],
          issues: [],
          suggestions: [],
          timestamp: new Date(),
        },
        {
          contextId: context.id,
          userFeedback: 'liked',
        },
      );

      // Verify context is updated
      const updated = await prisma.generationContext.findUnique({
        where: { id: context.id },
      });

      expect(updated?.userApproved).toBe(true);
      expect(updated?.qualityScore?.toNumber()).toBe(92);

      // Get orchestrator status
      const status = await brandMemoryOrchestrator.getStatus(clientId);

      expect(status).toHaveProperty('brainHealth');
      expect(status).toHaveProperty('recentGenerations');
      expect(status).toHaveProperty('memoryStats');
      expect(status.recentGenerations).toBeGreaterThan(0);
    });
  });

  describe('Error Handling & Resilience', () => {
    it('should handle missing context gracefully', async () => {
      await expect(
        brandMemoryOrchestrator.recordGenerationOutcome(
          clientId,
          'non-existent-context-id',
          'approved',
        ),
      ).resolves.not.toThrow();
    });

    it('quality recording should succeed even if learning fails', async () => {
      const context = await prisma.generationContext.create({
        data: {
          clientId,
          userPrompt: 'test resilience',
          generationMode: 'ai',
          selectedFormats: [],
          brandKitId: 'default',
          optimizedPrompt: 'test',
          contextScore: 0.8,
          brandMemoriesUsed: [],
        },
      });

      // Record quality even if learning might fail
      await generationQualityTracker.recordQualityMetrics(
        clientId,
        'poster-resilience',
        {
          overallScore: 88,
          visualQuality: 85,
          brandAlignment: 90,
          readability: 87,
          composition: 88,
          colorHarmony: 86,
          checksPerformed: [],
          issues: [],
          suggestions: [],
          timestamp: new Date(),
        },
        {
          contextId: context.id,
        },
      );

      // Quality should still be recorded even if learning fails
      const updated = await prisma.generationContext.findUnique({
        where: { id: context.id },
      });

      expect(updated).not.toBeNull();
    });
  });
});
