/**
 * Prompt Template Library — Reusable prompt templates by industry and effectiveness
 * Tracks which prompts generate highest quality, enables quick generation
 */
import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';

export interface PromptTemplate {
  id: string;
  clientId: string;
  name: string;
  description: string;
  category: string; // "product", "lifestyle", "promotional", "educational", etc.
  template: string; // Text with ${variables}
  variables?: string[];
  industry?: string;
  tone?: string;
  successRate: number;
  usageCount: number;
  averageQualityScore: number;
  isPublic: boolean;
  createdBy?: string;
  createdAt: Date;
}

export interface CostEstimate {
  promptTokens: number;
  imageCount: number;
  estimatedCostUSD: number;
  model: string;
  breakdown: {
    apiCallCost: number;
    imageProcessingCost: number;
    storageEstimatedMonthly: number;
  };
}

export class PromptTemplateLibraryService {
  /**
   * Create a new prompt template
   */
  async createTemplate(
    clientId: string,
    template: Omit<PromptTemplate, 'id' | 'clientId' | 'successRate' | 'usageCount' | 'averageQualityScore' | 'createdAt'>,
  ): Promise<PromptTemplate> {
    // Extract variables from template string
    const varMatches = template.template.match(/\$\{([^}]+)\}/g) || [];
    const variables = [...new Set(varMatches.map(v => v.replace(/\$\{|\}/g, '')))];

    const created = await prisma.promptHistory.create({
      data: {
        clientId,
        userPrompt: template.name,
        optimizedPrompt: template.template,
        generationAttempts: 0,
        successCount: 0,
        successRate: 0,
        industry: template.industry,
        // Store template metadata as custom fields
      },
    });

    logger.info('Prompt template created', {
      clientId,
      templateName: template.name,
      variables: variables.length,
    });

    return {
      id: created.id,
      clientId,
      name: template.name,
      description: template.description,
      category: template.category,
      template: template.template,
      variables,
      industry: template.industry,
      tone: template.tone,
      successRate: 0,
      usageCount: 0,
      averageQualityScore: 0,
      isPublic: template.isPublic,
      createdBy: template.createdBy,
      createdAt: created.createdAt,
    };
  }

  /**
   * Get all templates for a client
   */
  async getTemplates(clientId: string, category?: string): Promise<PromptTemplate[]> {
    const histories = await prisma.promptHistory.findMany({
      where: {
        clientId,
        ...(category && { industry: category }),
      },
      orderBy: { successRate: 'desc' },
    });

    return histories.map(h => ({
      id: h.id,
      clientId,
      name: h.userPrompt,
      description: '',
      category: 'saved',
      template: h.optimizedPrompt,
      variables: this.extractVariables(h.optimizedPrompt),
      industry: h.industry || undefined,
      tone: undefined,
      successRate: typeof h.successRate === 'number' ? h.successRate : 0,
      usageCount: h.generationAttempts || 0,
      averageQualityScore: typeof h.avgQualityScore === 'number' ? h.avgQualityScore : 0,
      isPublic: false,
      createdAt: h.createdAt,
    }));
  }

  /**
   * Get templates by industry (shared across all clients)
   */
  async getIndustryTemplates(industry: string): Promise<PromptTemplate[]> {
    const histories = await prisma.promptHistory.findMany({
      where: {
        industry,
        successRate: { gte: 70 }, // Only high-success templates
      },
      orderBy: { successRate: 'desc' },
      take: 20,
    });

    return histories.map(h => ({
      id: h.id,
      clientId: h.clientId,
      name: h.userPrompt,
      description: '',
      category: 'industry',
      template: h.optimizedPrompt,
      variables: this.extractVariables(h.optimizedPrompt),
      industry: h.industry || undefined,
      tone: undefined,
      successRate: typeof h.successRate === 'number' ? h.successRate : 0,
      usageCount: h.generationAttempts || 0,
      averageQualityScore: typeof h.avgQualityScore === 'number' ? h.avgQualityScore : 0,
      isPublic: true,
      createdAt: h.createdAt,
    }));
  }

  /**
   * Get top performing templates
   */
  async getTopTemplates(clientId: string, limit: number = 10): Promise<PromptTemplate[]> {
    return (await this.getTemplates(clientId)).slice(0, limit);
  }

  /**
   * Update template with new success metrics
   */
  async updateTemplateMetrics(
    templateId: string,
    qualityScore: number,
    userFeedback?: 'liked' | 'regenerated' | 'rejected',
  ): Promise<void> {
    const history = await prisma.promptHistory.findUnique({ where: { id: templateId } });
    if (!history) return;

    const newAttempts = (history.generationAttempts || 0) + 1;
    const newSuccesses = userFeedback === 'liked' ? (history.successCount || 0) + 1 : history.successCount;
    const newRate = newSuccesses / newAttempts;

    await prisma.promptHistory.update({
      where: { id: templateId },
      data: {
        generationAttempts: newAttempts,
        successCount: newSuccesses,
        successRate: newRate,
        avgQualityScore: qualityScore,
        lastUsedAt: new Date(),
      },
    });
  }

  /**
   * Estimate cost for AI generation
   */
  async estimateCost(
    prompt: string,
    imageCount: number = 1,
    model: string = 'dall-e-3',
  ): Promise<CostEstimate> {
    // GPT-4 Turbo pricing: $0.01 / 1K input tokens
    // DALL-E 3: $0.080 per image
    // Image storage: ~$0.05 / GB / month (assume 2MB per image)

    const promptTokens = Math.ceil(prompt.length / 4); // Rough estimate: 4 chars per token
    const imageTokens = imageCount * 1000; // Fixed cost per image generation

    let imageCost = 0;
    let apiCallCost = 0;

    if (model === 'dall-e-3') {
      imageCost = imageCount * 0.08;
    } else if (model === 'dall-e-2') {
      imageCost = imageCount * 0.02;
    }

    // API call cost for prompt optimization (GPT-4 Turbo)
    apiCallCost = (promptTokens / 1000 * 0.01) + (imageTokens / 1000 * 0.03);

    // Storage cost (estimate 2MB per image at $0.05/GB/month)
    const storageSizeGB = imageCount * 2 / 1024;
    const storageMonthly = storageSizeGB * 0.05;

    const totalCost = imageCost + apiCallCost;

    return {
      promptTokens,
      imageCount,
      estimatedCostUSD: totalCost,
      model,
      breakdown: {
        apiCallCost,
        imageProcessingCost: imageCost,
        storageEstimatedMonthly: storageMonthly,
      },
    };
  }

  /**
   * Estimate cost for bulk generation
   */
  async estimateBulkCost(
    clientId: string,
    posterSetIds: string[],
    formatIds: string[],
    promptsPerSet: number = 1,
  ): Promise<{
    totalCost: number;
    costPerPoster: number;
    breakdown: Record<string, any>;
  }> {
    const totalImages = posterSetIds.length * formatIds.length * promptsPerSet;
    const estimate = await this.estimateCost('', totalImages, 'dall-e-3');

    const costPerPoster = estimate.estimatedCostUSD / posterSetIds.length;

    return {
      totalCost: estimate.estimatedCostUSD,
      costPerPoster,
      breakdown: {
        totalImages,
        estimatedUSD: estimate.estimatedCostUSD,
        perImage: 0.08,
        storageMonthly: estimate.breakdown.storageEstimatedMonthly,
      },
    };
  }

  /**
   * Save a successful prompt as a template
   */
  async saveSuccessfulPrompt(
    clientId: string,
    prompt: string,
    qualityScore: number,
    industry?: string,
    userFeedback?: string,
  ): Promise<string> {
    const template = await prisma.promptHistory.create({
      data: {
        clientId,
        userPrompt: prompt.substring(0, 100), // Name is first 100 chars
        optimizedPrompt: prompt,
        generationAttempts: 1,
        successCount: qualityScore > 70 ? 1 : 0,
        successRate: qualityScore > 70 ? 100 : 0,
        avgQualityScore: qualityScore,
        industry,
      },
    });

    logger.info('Successful prompt saved as template', {
      clientId,
      templateId: template.id,
      qualityScore,
    });

    return template.id;
  }

  /**
   * Private: Extract variables from template
   */
  private extractVariables(template: string): string[] {
    const matches = template.match(/\$\{([^}]+)\}/g) || [];
    return [...new Set(matches.map(m => m.replace(/\$\{|\}/g, '')))];
  }
}

export const promptTemplateLibrary = new PromptTemplateLibraryService();
