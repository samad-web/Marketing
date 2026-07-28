/**
 * Context Builder — Constructs unified AI generation context
 * Combines Brand Kit, Brand Memory, Prompt Templates, and Quality History
 * into a single optimized prompt for OpenAI
 */
import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';
import * as brandKitService from './brand-kit.service.js';
import { aiMemoryStore } from './ai-memory-store.service.js';
import { promptTemplateLibrary } from './prompt-template-library.service.js';
import { generationQualityTracker } from './generation-quality-tracker.service.js';

export interface GenerationContext {
  brandKit: {
    company?: string;
    industry?: string;
    tone?: string;
    colors: string[];
    fonts: string[];
    assets: string[];
  };
  brandMemories: {
    preferredColors: string[];
    preferredFonts: string[];
    preferredLayouts: string[];
    preferredCtas: string[];
    successfulImageStyles: string[];
    keywordsTouse: string[];
    writingStyle: string;
  };
  qualityHistory: {
    avgScore: number;
    bestPerformers: string[];
    commonIssues: string[];
  };
  promptTemplate?: {
    name: string;
    successRate: number;
  };
  contextScore: number; // 0-1, how complete/confident the context is
  rawContext: string; // The final string to be used
}

export class ContextBuilder {
  /**
   * Build unified context for AI generation
   */
  async buildContext(
    clientId: string,
    userPrompt: string,
    options?: {
      generationMode?: 'template' | 'ai' | 'inspiration';
      templateId?: string;
      formats?: string[];
    },
  ): Promise<GenerationContext> {
    logger.info('Building generation context', {
      clientId,
      userPrompt: userPrompt.substring(0, 50),
    });

    // Load all context components in parallel
    const [brandKit, memories, qualityHistory, template] = await Promise.all([
      this.loadBrandKit(clientId),
      this.loadBrandMemories(clientId),
      this.loadQualityHistory(clientId),
      options?.templateId ? this.loadTemplate(clientId, options.templateId) : Promise.resolve(undefined),
    ]);

    // Build context object
    const context: GenerationContext = {
      brandKit,
      brandMemories: memories,
      qualityHistory,
      promptTemplate: template,
      contextScore: this.calculateContextScore(brandKit, memories, qualityHistory),
      rawContext: '', // Will be built below
    };

    // Build the actual prompt string
    context.rawContext = this.buildPromptString(userPrompt, context, options);

    logger.info('Context built', {
      clientId,
      contextScore: context.contextScore,
      memoriesIncluded: memories.preferredColors.length + memories.preferredFonts.length,
    });

    return context;
  }

  /**
   * Private: Load Brand Kit data
   */
  private async loadBrandKit(clientId: string) {
    const summary = await brandKitService.getBrandKitSummary(clientId);
    const company = await prisma.companyInfo.findUnique({ where: { clientId } });
    const tone = await prisma.toneOfVoice.findUnique({ where: { clientId } });

    return {
      company: company?.companyName,
      industry: company?.industry || undefined,
      tone: tone?.personality,
      colors: summary.colors.items.map((c: any) => `${c.name}: ${c.primary}`),
      fonts: summary.fonts.map((f: any) => `${f.name}: ${f.headingFont}/${f.bodyFont}`),
      assets: summary.assets.items.map((a: any) => a.name),
    };
  }

  /**
   * Private: Load Brand Memories
   */
  private async loadBrandMemories(clientId: string) {
    const [colors, fonts, layouts, ctas, imageStyles, keywords] = await Promise.all([
      aiMemoryStore.getMemoriesByType(clientId, 'color', { activeOnly: true, minConfidence: 0.6, limit: 10 }),
      aiMemoryStore.getMemoriesByType(clientId, 'font', { activeOnly: true, minConfidence: 0.6, limit: 10 }),
      aiMemoryStore.getMemoriesByType(clientId, 'layout', { activeOnly: true, minConfidence: 0.6, limit: 5 }),
      aiMemoryStore.getMemoriesByType(clientId, 'cta', { activeOnly: true, minConfidence: 0.6, limit: 5 }),
      aiMemoryStore.getMemoriesByType(clientId, 'image_style', { activeOnly: true, minConfidence: 0.6, limit: 5 }),
      aiMemoryStore.getMemoriesByType(clientId, 'keyword', { activeOnly: true, minConfidence: 0.6, limit: 20 }),
    ]);

    const writingStyle = await aiMemoryStore.getMemoriesByType(clientId, 'writing_style', {
      activeOnly: true,
      limit: 1,
    });

    return {
      preferredColors: colors.map(m => `${m.value} (confidence: ${Math.round(m.confidenceScore * 100)}%)`),
      preferredFonts: fonts.map(m => `${m.value} (confidence: ${Math.round(m.confidenceScore * 100)}%)`),
      preferredLayouts: layouts.map(m => m.value),
      preferredCtas: ctas.map(m => m.value),
      successfulImageStyles: imageStyles.map(m => m.value),
      keywordsTouse: keywords.map(m => m.value),
      writingStyle: writingStyle[0]?.value || 'professional',
    };
  }

  /**
   * Private: Load Quality History insights
   */
  private async loadQualityHistory(clientId: string) {
    const report = await generationQualityTracker.generateQualityReport(clientId, 30);
    const lowest = await generationQualityTracker.getLowestQualityGenerations(clientId, 5);

    // Extract common issues from lowest performers
    const commonIssues = new Map<string, number>();
    for (const gen of lowest) {
      for (const issue of gen.issues) {
        commonIssues.set(issue, (commonIssues.get(issue) || 0) + 1);
      }
    }

    return {
      avgScore: report.summary.overallAverage || 75,
      bestPerformers: report.distribution
        ? [`${report.distribution.excellent} excellent generations in last 30 days`]
        : [],
      commonIssues: Array.from(commonIssues.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([issue]) => issue),
    };
  }

  /**
   * Private: Load Template info
   */
  private async loadTemplate(clientId: string, templateId: string) {
    const template = await prisma.promptHistory.findUnique({
      where: { id: templateId },
    });

    if (!template) return undefined;

    return {
      name: template.userPrompt,
      successRate: typeof template.successRate === 'number'
        ? template.successRate
        : 0.5,
    };
  }

  /**
   * Private: Build the final prompt string
   */
  private buildPromptString(
    userPrompt: string,
    context: Omit<GenerationContext, 'rawContext'>,
    options?: any,
  ): string {
    const sections: string[] = [];

    // System prompt with brand guidelines
    sections.push(`You are an expert social media poster designer creating content for a brand.

BRAND GUIDELINES:
${context.brandKit.company ? `Company: ${context.brandKit.company}` : ''}
${context.brandKit.industry ? `Industry: ${context.brandKit.industry}` : ''}
${context.brandKit.tone ? `Brand Tone: ${context.brandKit.tone}` : ''}

BRAND COLORS TO USE (in order of preference):
${context.brandMemories.preferredColors.slice(0, 5).join('\n')}

BRAND FONTS:
${context.brandMemories.preferredFonts.slice(0, 3).join('\n')}

PREFERRED LAYOUTS:
${context.brandMemories.preferredLayouts.join(', ')}

SUCCESSFUL CTA STYLES:
${context.brandMemories.preferredCtas.join(', ')}

IMAGE STYLES THAT WORK WELL:
${context.brandMemories.successfulImageStyles.join(', ')}

KEY WORDS TO EMPHASIZE:
${context.brandMemories.keywordsTouse.slice(0, 10).join(', ')}

WRITING STYLE: ${context.brandMemories.writingStyle}

QUALITY TARGETS (based on past performance):
- Target quality score: ${context.qualityHistory.avgScore}/100
- Avoid these issues: ${context.qualityHistory.commonIssues.join(', ')}`);

    // Template guidance if available
    if (context.promptTemplate) {
      sections.push(`\nThis request is based on a successful prompt template with ${Math.round(context.promptTemplate.successRate * 100)}% success rate.`);
    }

    // User's actual prompt
    sections.push(`\n\nGENERATE: ${userPrompt}`);

    // Format specifications if provided
    if (options?.formats) {
      sections.push(`\nFormats required: ${options.formats.join(', ')}`);
    }

    sections.push(`\nEnsure all branding guidelines are followed. Quality target: ${context.qualityHistory.avgScore}/100`);

    return sections.join('\n');
  }

  /**
   * Private: Calculate context completeness score
   */
  private calculateContextScore(
    brandKit: any,
    memories: any,
    qualityHistory: any,
  ): number {
    let score = 0;
    let maxScore = 0;

    // Brand Kit completeness (max 0.3)
    maxScore += 0.3;
    score += (brandKit.company ? 0.1 : 0) +
             (brandKit.industry ? 0.1 : 0) +
             (brandKit.colors.length > 0 ? 0.1 : 0);

    // Brand Memory completeness (max 0.4)
    maxScore += 0.4;
    score += Math.min(0.4, (
      (memories.preferredColors.length / 5) * 0.1 +
      (memories.preferredFonts.length / 3) * 0.1 +
      (memories.preferredLayouts.length / 5) * 0.1 +
      (memories.keywordsTouse.length / 10) * 0.1
    ));

    // Quality History completeness (max 0.3)
    maxScore += 0.3;
    score += (qualityHistory.avgScore > 60 ? 0.15 : 0) +
             (qualityHistory.commonIssues.length > 0 ? 0.15 : 0);

    return Math.round((score / maxScore) * 100) / 100;
  }
}

export const contextBuilder = new ContextBuilder();
