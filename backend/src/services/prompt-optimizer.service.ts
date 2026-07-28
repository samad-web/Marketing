/**
 * Prompt Optimizer — Improve prompts using learned brand patterns
 * Automatically enhances user prompts with high-confidence brand memories
 */
import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';
import { aiMemoryStore } from './ai-memory-store.service.js';

export interface PromptOptimizationResult {
  originalPrompt: string;
  optimizedPrompt: string;
  enhancementsSuggested: Array<{
    type: string;
    value: string;
    confidence: number;
    category: string;
  }>;
  contextScore: number;
  applyAutomatically: boolean;
}

export class PromptOptimizer {
  /**
   * Optimize a prompt using learned brand memories
   */
  async optimizePrompt(
    clientId: string,
    userPrompt: string,
    options?: {
      minConfidence?: number;
      maxSuggestions?: number;
      autoApply?: boolean;
    },
  ): Promise<PromptOptimizationResult> {
    logger.info('Optimizing prompt', { clientId, minConfidence: options?.minConfidence });

    const minConfidence = options?.minConfidence || 0.6;
    const maxSuggestions = options?.maxSuggestions || 10;
    const autoApply = options?.autoApply !== false; // Default to true

    // Get high-confidence memories by type
    const colorMemories = await aiMemoryStore.getMemoriesByType(clientId, 'color', {
      activeOnly: true,
      minConfidence,
      limit: 3,
    });

    const fontMemories = await aiMemoryStore.getMemoriesByType(clientId, 'font', {
      activeOnly: true,
      minConfidence,
      limit: 3,
    });

    const layoutMemories = await aiMemoryStore.getMemoriesByType(clientId, 'layout', {
      activeOnly: true,
      minConfidence,
      limit: 3,
    });

    const ctaMemories = await aiMemoryStore.getMemoriesByType(clientId, 'cta', {
      activeOnly: true,
      minConfidence,
      limit: 3,
    });

    const keywordMemories = await aiMemoryStore.getMemoriesByType(clientId, 'keyword', {
      activeOnly: true,
      minConfidence,
      limit: 5,
    });

    const styleMemories = await aiMemoryStore.getMemoriesByType(clientId, 'writing_style', {
      activeOnly: true,
      minConfidence,
      limit: 2,
    });

    const enhancements: PromptOptimizationResult['enhancementsSuggested'] = [];

    // Build suggestions
    const getConfidence = (cs: any) => typeof cs === 'number' ? cs : (cs.toNumber?.() || 0);

    if (colorMemories.length > 0) {
      colorMemories.forEach(m => {
        enhancements.push({
          type: m.memoryType,
          value: m.value,
          confidence: getConfidence(m.confidenceScore),
          category: 'color',
        });
      });
    }

    if (fontMemories.length > 0) {
      fontMemories.forEach(m => {
        enhancements.push({
          type: m.memoryType,
          value: m.value,
          confidence: getConfidence(m.confidenceScore),
          category: 'typography',
        });
      });
    }

    if (layoutMemories.length > 0) {
      layoutMemories.forEach(m => {
        enhancements.push({
          type: m.memoryType,
          value: m.value,
          confidence: getConfidence(m.confidenceScore),
          category: 'layout',
        });
      });
    }

    if (ctaMemories.length > 0) {
      ctaMemories.forEach(m => {
        enhancements.push({
          type: m.memoryType,
          value: m.value,
          confidence: getConfidence(m.confidenceScore),
          category: 'cta',
        });
      });
    }

    if (keywordMemories.length > 0) {
      keywordMemories.forEach(m => {
        enhancements.push({
          type: m.memoryType,
          value: m.value,
          confidence: getConfidence(m.confidenceScore),
          category: 'keyword',
        });
      });
    }

    if (styleMemories.length > 0) {
      styleMemories.forEach(m => {
        enhancements.push({
          type: m.memoryType,
          value: m.value,
          confidence: getConfidence(m.confidenceScore),
          category: 'style',
        });
      });
    }

    // Calculate context score (how complete the optimization is)
    const contextScore = this.calculateContextScore(
      colorMemories.length,
      fontMemories.length,
      layoutMemories.length,
      ctaMemories.length,
      keywordMemories.length,
      styleMemories.length,
    );

    // Build optimized prompt
    const optimizedPrompt = this.buildOptimizedPrompt(
      userPrompt,
      colorMemories,
      fontMemories,
      layoutMemories,
      ctaMemories,
      keywordMemories,
      styleMemories,
    );

    logger.info('Prompt optimized', {
      clientId,
      contextScore,
      suggestionsCount: enhancements.length,
    });

    return {
      originalPrompt: userPrompt,
      optimizedPrompt,
      enhancementsSuggested: enhancements.slice(0, maxSuggestions),
      contextScore,
      applyAutomatically: autoApply && contextScore > 0.7,
    };
  }

  /**
   * Get optimization suggestions for a prompt
   */
  async getSuggestions(
    clientId: string,
    userPrompt: string,
    minConfidence: number = 0.6,
  ): Promise<{
    suggestions: Array<{
      type: string;
      value: string;
      confidence: number;
      reason: string;
    }>;
    recommendedOptimizations: string[];
  }> {
    const optimization = await this.optimizePrompt(clientId, userPrompt, { minConfidence });

    return {
      suggestions: optimization.enhancementsSuggested.map(s => ({
        type: s.type,
        value: s.value,
        confidence: s.confidence,
        reason: `High-confidence ${s.category} pattern from recent successes`,
      })),
      recommendedOptimizations: [
        optimization.contextScore > 0.8 ? 'Context is comprehensive, apply all suggestions' : undefined,
        optimization.contextScore > 0.6 ? 'Context is good, most suggestions should help' : undefined,
        optimization.contextScore <= 0.6 ? 'Context is limited, consider providing more brand data' : undefined,
      ].filter(Boolean) as string[],
    };
  }

  /**
   * Private: Calculate how complete the context is
   */
  private calculateContextScore(
    colorCount: number,
    fontCount: number,
    layoutCount: number,
    ctaCount: number,
    keywordCount: number,
    styleCount: number,
  ): number {
    let score = 0;

    // Color completeness (20%)
    if (colorCount >= 3) score += 0.2;
    else if (colorCount >= 1) score += colorCount / 3 * 0.2;

    // Font completeness (15%)
    if (fontCount >= 2) score += 0.15;
    else if (fontCount >= 1) score += 0.075;

    // Layout completeness (15%)
    if (layoutCount >= 2) score += 0.15;
    else if (layoutCount >= 1) score += 0.075;

    // CTA completeness (15%)
    if (ctaCount >= 2) score += 0.15;
    else if (ctaCount >= 1) score += 0.075;

    // Keyword completeness (20%)
    if (keywordCount >= 5) score += 0.2;
    else if (keywordCount > 0) score += (keywordCount / 5) * 0.2;

    // Style completeness (15%)
    if (styleCount >= 1) score += 0.15;

    return Math.min(1.0, score);
  }

  /**
   * Private: Build optimized prompt from memories
   */
  private buildOptimizedPrompt(
    userPrompt: string,
    colors: any[],
    fonts: any[],
    layouts: any[],
    ctas: any[],
    keywords: any[],
    styles: any[],
  ): string {
    let optimized = userPrompt;

    // Add color guidance if available
    if (colors.length > 0) {
      const colorList = colors.map(c => c.value).join(', ');
      optimized += `\n\nUse these preferred colors: ${colorList}`;
    }

    // Add font guidance if available
    if (fonts.length > 0) {
      const fontList = fonts.map(f => f.value).join(', ');
      optimized += `\nPreferred fonts: ${fontList}`;
    }

    // Add layout guidance if available
    if (layouts.length > 0) {
      const layoutList = layouts.map(l => l.value).join('; ');
      optimized += `\nSuccessful layouts: ${layoutList}`;
    }

    // Add CTA guidance if available
    if (ctas.length > 0) {
      const ctaList = ctas.map(c => c.value).join(', ');
      optimized += `\nEffective CTAs: ${ctaList}`;
    }

    // Add keyword guidance if available
    if (keywords.length > 0) {
      const keywordList = keywords.map(k => k.value).join(', ');
      optimized += `\nKey words to include: ${keywordList}`;
    }

    // Add style guidance if available
    if (styles.length > 0) {
      const styleList = styles.map(s => s.value).join(', ');
      optimized += `\nWriting style: ${styleList}`;
    }

    return optimized;
  }

  /**
   * Compare two prompts to highlight improvements
   */
  async comparePrompts(original: string, optimized: string): Promise<{
    addedContent: string[];
    removedContent: string[];
    improvementAreas: string[];
  }> {
    const originalWords = new Set(original.toLowerCase().split(/\W+/));
    const optimizedWords = new Set(optimized.toLowerCase().split(/\W+/));

    const added = Array.from(optimizedWords).filter(w => !originalWords.has(w) && w.length > 3);
    const removed = Array.from(originalWords).filter(w => !optimizedWords.has(w) && w.length > 3);

    const areas: string[] = [];
    if (added.some(w => ['color', 'font', 'layout'].includes(w))) areas.push('visual design');
    if (added.some(w => ['cta', 'button', 'action'].includes(w))) areas.push('call-to-action');
    if (added.some(w => ['keyword', 'emphasize', 'highlight'].includes(w))) areas.push('key messaging');
    if (added.some(w => ['style', 'tone', 'voice'].includes(w))) areas.push('writing style');

    return {
      addedContent: added.slice(0, 10),
      removedContent: removed.slice(0, 5),
      improvementAreas: areas,
    };
  }
}

export const promptOptimizer = new PromptOptimizer();
