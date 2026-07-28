/**
 * Learning Engine — Automatically discover and record patterns from generations
 * Analyzes approved generations to extract successful brand patterns
 */
import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';
import { aiMemoryStore } from './ai-memory-store.service.js';

export interface LearningAnalysis {
  discoveredMemories: Array<{
    memoryType: string;
    value: string;
    confidence: number;
    reason: string;
  }>;
  deduplicatedMemories: number;
  newMemories: number;
  updatedMemories: number;
}

export class LearningEngine {
  /**
   * Analyze an approved generation and extract learnings
   */
  async learnFromApprovedGeneration(
    clientId: string,
    contextId: string,
    qualityScore?: number,
  ): Promise<LearningAnalysis> {
    logger.info('Learning from approved generation', {
      clientId,
      contextId,
      qualityScore,
    });

    const context = await prisma.generationContext.findUnique({
      where: { id: contextId },
    });

    if (!context || context.clientId !== clientId || context.userApproved !== true) {
      logger.warn('Invalid context for learning', { contextId, approved: context?.userApproved });
      return { discoveredMemories: [], deduplicatedMemories: 0, newMemories: 0, updatedMemories: 0 };
    }

    const discovered: LearningAnalysis['discoveredMemories'] = [];
    let deduped = 0;
    let newCount = 0;
    let updatedCount = 0;

    // Extract learnings from the optimized prompt
    const keywords = this.extractKeywords(context.optimizedPrompt);
    for (const keyword of keywords) {
      const existing = await aiMemoryStore.findMemoriesByValue(clientId, keyword);
      if (existing.length > 0) {
        deduped++;
        // Update existing memory
        await aiMemoryStore.recordSuccess(clientId, existing[0].id);
        updatedCount++;
      } else {
        // Record new keyword
        await aiMemoryStore.recordMemory(clientId, 'keyword', keyword, {
          sourceType: 'approved_poster',
          sourceId: contextId,
          confidenceScore: Math.min(1.0, (qualityScore || 75) / 100),
          description: `Keyword from approved generation (quality: ${qualityScore || 75})`,
        });
        discovered.push({
          memoryType: 'keyword',
          value: keyword,
          confidence: Math.min(1.0, (qualityScore || 75) / 100),
          reason: 'Extracted from successful generation',
        });
        newCount++;
      }
    }

    // Extract tone/style from writing
    const writingStyle = this.analyzeWritingStyle(context.optimizedPrompt, context.userPrompt);
    if (writingStyle) {
      const existing = await aiMemoryStore.findMemoriesByValue(clientId, writingStyle);
      if (existing.length > 0) {
        deduped++;
        await aiMemoryStore.recordSuccess(clientId, existing[0].id);
        updatedCount++;
      } else {
        await aiMemoryStore.recordMemory(clientId, 'writing_style', writingStyle, {
          sourceType: 'approved_poster',
          sourceId: contextId,
          confidenceScore: 0.7,
          description: 'Writing style extracted from successful generation',
        });
        discovered.push({
          memoryType: 'writing_style',
          value: writingStyle,
          confidence: 0.7,
          reason: 'Identified from tone and phrasing',
        });
        newCount++;
      }
    }

    logger.info('Learning complete', {
      clientId,
      discovered: discovered.length,
      deduped,
      newMemories: newCount,
    });

    return {
      discoveredMemories: discovered,
      deduplicatedMemories: deduped,
      newMemories: newCount,
      updatedMemories: updatedCount,
    };
  }

  /**
   * Learn from multiple approved generations (bulk learning)
   */
  async learnFromMultipleGenerations(
    clientId: string,
    contextIds: string[],
  ): Promise<{
    totalDiscovered: number;
    totalNew: number;
    totalUpdated: number;
    results: LearningAnalysis[];
  }> {
    logger.info('Batch learning from generations', {
      clientId,
      count: contextIds.length,
    });

    const results = await Promise.all(
      contextIds.map(id => this.learnFromApprovedGeneration(clientId, id)),
    );

    const summary = {
      totalDiscovered: results.reduce((sum, r) => sum + r.discoveredMemories.length, 0),
      totalNew: results.reduce((sum, r) => sum + r.newMemories, 0),
      totalUpdated: results.reduce((sum, r) => sum + r.updatedMemories, 0),
      results,
    };

    logger.info('Batch learning complete', summary);
    return summary;
  }

  /**
   * Analyze rejected generation to identify issues
   */
  async learnFromRejectedGeneration(
    clientId: string,
    contextId: string,
    reason?: string,
  ): Promise<{ memoriesToDowngrade: string[] }> {
    logger.info('Learning from rejected generation', { clientId, contextId, reason });

    const context = await prisma.generationContext.findUnique({
      where: { id: contextId },
    });

    if (!context) return { memoriesToDowngrade: [] };

    const toDowngrade: string[] = [];

    // Lower confidence on memories used in rejected generation
    const brandMemoriesUsed = context.brandMemoriesUsed || [];
    for (const memoryId of brandMemoriesUsed) {
      const memory = await prisma.brandMemory.findUnique({ where: { id: memoryId } });
      if (memory) {
        await aiMemoryStore.recordFailure(clientId, memoryId);
        toDowngrade.push(memory.value);
      }
    }

    logger.info('Downgraded memories from rejection', {
      clientId,
      count: toDowngrade.length,
      memories: toDowngrade,
    });

    return { memoriesToDowngrade: toDowngrade };
  }

  /**
   * Private: Extract keywords from prompt
   */
  private extractKeywords(prompt: string): string[] {
    const keywords = new Set<string>();

    // Extract words in quotes
    const quoted = prompt.match(/"([^"]+)"/g) || [];
    quoted.forEach(q => {
      const word = q.replace(/"/g, '').trim();
      if (word.length > 3 && !this.isCommonWord(word)) {
        keywords.add(word);
      }
    });

    // Extract capitalized phrases (likely important)
    const capitalized = prompt.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*/g) || [];
    capitalized.forEach(phrase => {
      if (phrase.length > 3) {
        keywords.add(phrase);
      }
    });

    // Extract after specific markers
    const markers = ['emphasize', 'focus', 'highlight', 'use', 'include'];
    markers.forEach(marker => {
      const regex = new RegExp(`${marker}[:\\s]+([^.!?;]+)`, 'gi');
      let match;
      while ((match = regex.exec(prompt)) !== null) {
        const words = match[1].split(/[,;]/).map(w => w.trim());
        words.forEach(w => {
          if (w.length > 3) keywords.add(w);
        });
      }
    });

    return Array.from(keywords).slice(0, 20); // Limit to top 20
  }

  /**
   * Private: Analyze writing style from prompt and user input
   */
  private analyzeWritingStyle(optimizedPrompt: string, userPrompt: string): string | null {
    // Look for style indicators
    const styleIndicators = [
      { marker: 'formal', style: 'formal' },
      { marker: 'casual', style: 'casual' },
      { marker: 'professional', style: 'professional' },
      { marker: 'friendly', style: 'friendly' },
      { marker: 'playful', style: 'playful' },
      { marker: 'authoritative', style: 'authoritative' },
      { marker: 'conversational', style: 'conversational' },
    ];

    for (const { marker, style } of styleIndicators) {
      if (optimizedPrompt.toLowerCase().includes(marker)) {
        return style;
      }
    }

    // Infer from prompt length and punctuation
    const avgWordLength = optimizedPrompt.split(' ').reduce((sum, w) => sum + w.length, 0) / optimizedPrompt.split(' ').length;
    const exclamationCount = (optimizedPrompt.match(/!/g) || []).length;

    if (exclamationCount > 3) return 'playful';
    if (avgWordLength > 6) return 'formal';
    if (exclamationCount === 0 && avgWordLength < 5) return 'casual';

    return null;
  }

  /**
   * Private: Check if word is common (noise)
   */
  private isCommonWord(word: string): boolean {
    const common = [
      'the', 'and', 'for', 'with', 'from', 'that', 'this', 'these', 'those',
      'your', 'our', 'their', 'what', 'which', 'about', 'would', 'could',
    ];
    return common.includes(word.toLowerCase());
  }
}

export const learningEngine = new LearningEngine();
