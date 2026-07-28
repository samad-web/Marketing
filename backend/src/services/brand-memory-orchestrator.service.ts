/**
 * Brand Memory Orchestrator — Central AI Generation Coordinator
 * Orchestrates the complete flow:
 * User Prompt → Context Builder → OpenAI → Save to DB → Update Memory
 * Phase 4: Integrated cache invalidation on data changes
 */
import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';
import { unifiedOpenAI } from '../lib/unified-openai.service.js';
import { contextBuilder, type GenerationContext } from './context-builder.service.js';
import { aiMemoryStore } from './ai-memory-store.service.js';
import { learningEngine } from './learning-engine.service.js';
import { contextCache } from './context-cache.service.js';

export interface OrchestratedGenerationRequest {
  clientId: string;
  userPrompt: string;
  generationMode: 'template' | 'ai' | 'inspiration';
  templateId?: string;
  formats: string[];
}

export interface OrchestratedGenerationResponse {
  requestId: string;
  context: GenerationContext;
  openaiResponse?: any;
  posterSetId?: string;
  success: boolean;
  error?: string;
  durationMs: number;
}

export class BrandMemoryOrchestrator {
  /**
   * Main orchestrated generation flow
   * Entry point for all AI generations through the memory system
   */
  async generateWithMemory(
    request: OrchestratedGenerationRequest,
  ): Promise<OrchestratedGenerationResponse> {
    const startTime = Date.now();
    const requestId = `gen-${Date.now()}-${Math.random().toString(36).substring(7)}`;

    logger.info('Orchestrated generation started', {
      requestId,
      clientId: request.clientId,
      mode: request.generationMode,
    });

    try {
      // Step 1: Build unified context
      const context = await contextBuilder.buildContext(
        request.clientId,
        request.userPrompt,
        {
          generationMode: request.generationMode,
          templateId: request.templateId,
          formats: request.formats,
        },
      );

      logger.info('Context built', {
        requestId,
        contextScore: context.contextScore,
      });

      // Step 2: Record context to database
      const generationContext = await prisma.generationContext.create({
        data: {
          clientId: request.clientId,
          userPrompt: request.userPrompt,
          generationMode: request.generationMode,
          selectedFormats: request.formats,
          brandKitId: 'current', // Could track version
          promptTemplateId: request.templateId,
          optimizedPrompt: context.rawContext,
          contextScore: context.contextScore,
          brandMemoriesUsed: [], // Track which memories were used
        },
      });

      logger.info('Context recorded', { requestId, contextId: generationContext.id });

      // Step 3: Call OpenAI with full context
      const openaiResponse = await this.callOpenAIWithContext(
        context.rawContext,
        request.generationMode,
      );

      logger.info('OpenAI responded', {
        requestId,
        tokensUsed: openaiResponse.usage?.total_tokens,
      });

      // Step 4: Update generation context with response
      await prisma.generationContext.update({
        where: { id: generationContext.id },
        data: {
          userApproved: null, // Awaiting founder feedback
        },
      });

      return {
        requestId,
        context,
        openaiResponse,
        success: true,
        durationMs: Date.now() - startTime,
      };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);

      logger.error('Orchestrated generation failed', {
        requestId,
        clientId: request.clientId,
        error: errorMsg,
      });

      return {
        requestId,
        context: await contextBuilder.buildContext(request.clientId, request.userPrompt),
        success: false,
        error: errorMsg,
        durationMs: Date.now() - startTime,
      };
    }
  }

  /**
   * Record generation outcome (approval, edit, rejection)
   * Feeds back into the memory system
   */
  async recordGenerationOutcome(
    clientId: string,
    contextId: string,
    outcome: 'approved' | 'edited' | 'regenerated' | 'rejected',
    qualityScore?: number,
  ): Promise<void> {
    logger.info('Recording generation outcome', {
      clientId,
      contextId,
      outcome,
      qualityScore,
    });

    const context = await prisma.generationContext.findUnique({
      where: { id: contextId },
    });

    if (!context || context.clientId !== clientId) {
      logger.warn('Context not found', { clientId, contextId });
      return;
    }

    // Update context with outcome
    await prisma.generationContext.update({
      where: { id: contextId },
      data: {
        userFeedback: outcome,
        userApproved: outcome === 'approved',
        qualityScore: qualityScore || undefined,
      },
    });

    // Update memory based on outcome
    if (outcome === 'approved') {
      await this.recordSuccessfulGeneration(clientId, context);
      // Trigger automatic learning from this approved generation
      await learningEngine.learnFromApprovedGeneration(clientId, contextId, qualityScore);
    } else if (outcome === 'rejected') {
      await this.recordFailedGeneration(clientId, context);
      // Track why this generation failed for future improvement
      await learningEngine.learnFromRejectedGeneration(clientId, contextId);
    }

    // Update brain state
    await this.updateBrainState(clientId);
  }

  /**
   * Private: Extract and record successful patterns
   */
  private async recordSuccessfulGeneration(
    clientId: string,
    context: any,
  ): Promise<void> {
    logger.info('Recording successful generation for learning', {
      clientId,
      contextId: context.id,
    });

    // Extract key patterns from the successful context
    // These would normally come from the actual poster that was generated
    // For now, we record that this prompt was successful

    if (context.promptTemplateId) {
      await aiMemoryStore.recordMemory(
        clientId,
        'prompt_fragment',
        context.userPrompt,
        {
          sourceType: 'approved_poster',
          sourceId: context.promptTemplateId,
          confidenceScore: 0.8,
          description: 'Successfully used prompt',
        },
      );
    }
  }

  /**
   * Private: Record failed generation for avoidance
   */
  private async recordFailedGeneration(clientId: string, context: any): Promise<void> {
    logger.info('Recording rejected generation for learning', {
      clientId,
      contextId: context.id,
    });

    // Lower confidence on used memories if generation was rejected
    // This is a simple feedback: if a memory was used in a rejected generation,
    // reduce its confidence slightly
  }

  /**
   * Generate image via unified wrapper
   */
  async generateImage(input: {
    clientId: string;
    prompt: string;
    size?: string;
    quality?: 'standard' | 'hd';
  }): Promise<{ success: boolean; imageUrl?: string; error?: string; metadata: any }> {
    logger.info('Orchestrator: Image generation requested', {
      clientId: input.clientId,
      promptLength: input.prompt.length,
    });

    const result = await unifiedOpenAI.generateImage({
      prompt: input.prompt,
      size: input.size || '1024x1024',
      quality: input.quality || 'standard',
      n: 1,
      responseFormat: 'url',
    });

    if (!result.success) {
      logger.error('Image generation failed', {
        clientId: input.clientId,
        error: result.error?.message,
      });
      return {
        success: false,
        error: result.error?.message,
        metadata: result.metadata,
      };
    }

    const imageUrl = result.data?.data[0]?.url;
    logger.info('Image generated successfully', {
      clientId: input.clientId,
      durationMs: result.metadata.durationMs,
    });

    return {
      success: true,
      imageUrl,
      metadata: result.metadata,
    };
  }

  /**
   * Edit image via unified wrapper
   */
  async editImage(input: {
    clientId: string;
    image: Buffer;
    prompt: string;
    mask?: Buffer;
    size?: string;
  }): Promise<{ success: boolean; imageUrl?: string; error?: string; metadata: any }> {
    logger.info('Orchestrator: Image editing requested', {
      clientId: input.clientId,
      promptLength: input.prompt.length,
    });

    const result = await unifiedOpenAI.editImage({
      image: input.image,
      prompt: input.prompt,
      mask: input.mask,
      size: input.size || '1024x1024',
      n: 1,
      responseFormat: 'url',
    });

    if (!result.success) {
      logger.error('Image editing failed', {
        clientId: input.clientId,
        error: result.error?.message,
      });
      return {
        success: false,
        error: result.error?.message,
        metadata: result.metadata,
      };
    }

    const imageUrl = result.data?.data[0]?.url;
    logger.info('Image edited successfully', {
      clientId: input.clientId,
      durationMs: result.metadata.durationMs,
    });

    return {
      success: true,
      imageUrl,
      metadata: result.metadata,
    };
  }

  /**
   * Generate text via unified wrapper (chat completion)
   */
  async generateText(input: {
    clientId: string;
    prompt: string;
    model?: string;
    temperature?: number;
    maxTokens?: number;
  }): Promise<{ success: boolean; text?: string; error?: string; metadata: any }> {
    logger.info('Orchestrator: Text generation requested', {
      clientId: input.clientId,
      model: input.model || 'gpt-4-turbo',
      promptLength: input.prompt.length,
    });

    const result = await unifiedOpenAI.chatCompletion({
      model: input.model || 'gpt-4-turbo',
      messages: [
        {
          role: 'system',
          content: 'You are an expert social media poster designer. Follow all brand guidelines provided.',
        },
        {
          role: 'user',
          content: input.prompt,
        },
      ],
      temperature: input.temperature ?? 0.7,
      maxTokens: input.maxTokens || 1500,
    });

    if (!result.success) {
      logger.error('Text generation failed', {
        clientId: input.clientId,
        error: result.error?.message,
      });
      return {
        success: false,
        error: result.error?.message,
        metadata: result.metadata,
      };
    }

    const text = result.data?.choices[0]?.message?.content;
    logger.info('Text generated successfully', {
      clientId: input.clientId,
      durationMs: result.metadata.durationMs,
      tokens: result.data?.usage?.totalTokens,
    });

    return {
      success: true,
      text,
      metadata: result.metadata,
    };
  }

  /**
   * Record quality metrics for a generation
   */
  async recordQualityMetrics(input: {
    clientId: string;
    contextId: string;
    metrics: {
      brandScore?: number;
      qualityScore?: number;
      promptScore?: number;
      generationTime?: number;
      generationCost?: number;
      imageQuality?: number;
    };
  }): Promise<void> {
    logger.info('Recording quality metrics', {
      clientId: input.clientId,
      contextId: input.contextId,
      metrics: input.metrics,
    });

    try {
      await prisma.generationContext.update({
        where: { id: input.contextId },
        data: {
          qualityScore: input.metrics.qualityScore,
        },
      });

      // Store detailed metrics in audit log if needed
      await prisma.auditEvent.create({
        data: {
          clientId: input.clientId,
          eventType: 'SYSTEM_EVENT',
          severity: 'info',
          entityType: 'GenerationMetrics',
          entityId: input.contextId,
          action: 'recorded',
          description: 'Generation metrics recorded',
          details: {
            contextId: input.contextId,
            metrics: input.metrics,
            timestamp: new Date(),
          } as any,
        },
      });

      logger.info('Quality metrics recorded', {
        clientId: input.clientId,
        contextId: input.contextId,
      });
    } catch (error) {
      logger.error('Failed to record quality metrics', {
        clientId: input.clientId,
        contextId: input.contextId,
        error,
      });
    }
  }

  /**
   * Invalidate context cache for a client
   * Phase 4: Called when Brand Kit, Memories, or Templates change
   */
  async invalidateContextCache(clientId: string, reason: string = 'data_changed'): Promise<number> {
    const invalidated = await contextCache.invalidateClient(clientId, reason);
    logger.info('Context cache invalidated', {
      clientId,
      reason,
      entriesCleared: invalidated,
    });
    return invalidated;
  }

  /**
   * Private: Call OpenAI with optimized context (text generation)
   */
  private async callOpenAIWithContext(prompt: string, mode: string): Promise<any> {
    try {
      const result = await unifiedOpenAI.chatCompletion({
        model: 'gpt-4-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are an expert social media poster designer. Follow all brand guidelines provided.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0.7,
        maxTokens: 1500,
      });

      if (!result.success) {
        throw new Error(result.error?.message || 'OpenAI call failed');
      }

      return result.data;
    } catch (error) {
      logger.error('OpenAI call failed', { error });
      throw error;
    }
  }

  /**
   * Private: Update brain state (overall AI health)
   */
  private async updateBrainState(clientId: string): Promise<void> {
    const memories = await prisma.brandMemory.findMany({
      where: { clientId },
    });

    const activeMemories = memories.filter((m: any) => m.isActive);
    const avgConfidence = activeMemories.length > 0
      ? activeMemories.reduce((sum: number, m: any) => sum + (typeof m.confidenceScore === 'number' ? m.confidenceScore : m.confidenceScore.toNumber()), 0) / activeMemories.length
      : 0.5;

    const brainState = await prisma.brainState.findUnique({
      where: { clientId },
    });

    if (brainState) {
      await prisma.brainState.update({
        where: { clientId },
        data: {
          totalMemories: memories.length,
          activeMemories: activeMemories.length,
          avgConfidence,
          lastLearningAt: new Date(),
        },
      });
    } else {
      await prisma.brainState.create({
        data: {
          clientId,
          totalMemories: memories.length,
          activeMemories: activeMemories.length,
          avgConfidence,
        },
      });
    }
  }

  /**
   * Get orchestrator status for a client
   */
  async getStatus(clientId: string): Promise<{
    brainHealth: any;
    recentGenerations: number;
    memoryStats: any;
  }> {
    const brainState = await prisma.brainState.findUnique({
      where: { clientId },
    });

    const recentContexts = await prisma.generationContext.findMany({
      where: {
        clientId,
        createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }, // Last 7 days
      },
    });

    const memories = await prisma.brandMemory.findMany({
      where: { clientId, isActive: true },
    });

    const memorysByType = new Map<string, number>();
    for (const m of memories) {
      memorysByType.set(m.memoryType, (memorysByType.get(m.memoryType) || 0) + 1);
    }

    return {
      brainHealth: brainState || { totalMemories: 0, activeMemories: 0, avgConfidence: 0 },
      recentGenerations: recentContexts.length,
      memoryStats: Object.fromEntries(memorysByType),
    };
  }
}

export const brandMemoryOrchestrator = new BrandMemoryOrchestrator();
