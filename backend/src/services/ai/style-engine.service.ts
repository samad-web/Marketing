import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { PresetService } from './preset.service.js';
import type { StylePreset } from '@prisma/client';

const StyleApplicationSchema = z.object({
  basePrompt: z.string(),
  appliedStyle: z.object({
    colorTone: z.string(),
    photographyStyle: z.string(),
    composition: z.string(),
  }),
  styleKeywords: z.array(z.string()),
  enhancedPrompt: z.string(),
  styleMetadata: z.object({
    styleId: z.string(),
    styleName: z.string(),
    colorGuidance: z.string(),
    photographyTips: z.string(),
  }),
});

export type StyleApplication = z.infer<typeof StyleApplicationSchema>;

const StyleRecommendationSchema = z.object({
  styleId: z.string(),
  styleName: z.string(),
  description: z.string(),
  matchScore: z.number().min(0).max(1),
  reasoning: z.array(z.string()),
  applicableIndustries: z.array(z.string()).optional(),
});

export type StyleRecommendation = z.infer<typeof StyleRecommendationSchema>;

export class StyleEngineService {
  private presetService: PresetService;

  constructor() {
    this.presetService = new PresetService();
  }

  async listStyles(): Promise<StylePreset[]> {
    return this.presetService.getStylePresets();
  }

  async getStyle(styleId: string): Promise<StylePreset | null> {
    return this.presetService.getStylePresetById(styleId);
  }

  async validateStyle(styleId: string): Promise<{
    valid: boolean;
    message?: string;
    metadata?: StylePreset;
  }> {
    const style = await this.getStyle(styleId);

    if (!style) {
      return {
        valid: false,
        message: `Style "${styleId}" not found`,
      };
    }

    if (!style.isActive) {
      return {
        valid: false,
        message: `Style "${styleId}" is not active`,
      };
    }

    // Validate required fields
    if (!style.colorTone || !style.photographyStyle || !style.composition) {
      return {
        valid: false,
        message: `Style "${styleId}" is missing required fields`,
      };
    }

    return {
      valid: true,
      metadata: style,
    };
  }

  applyStyleToPrompt(
    basePrompt: string,
    style: StylePreset,
    additionalContext?: { industry?: string; brandPersonality?: string }
  ): StyleApplication {
    const styleInstructions: string[] = [];

    // Build style instructions
    if (style.colorTone) {
      styleInstructions.push(`Color palette: ${style.colorTone}`);
    }
    if (style.photographyStyle) {
      styleInstructions.push(`Photography approach: ${style.photographyStyle}`);
    }
    if (style.composition) {
      styleInstructions.push(`Visual composition: ${style.composition}`);
    }

    // Add industry context if applicable
    if (
      additionalContext?.industry &&
      style.applicableIndustries &&
      (style.applicableIndustries as string[]).some(ind =>
        ind.toLowerCase().includes(additionalContext.industry!.toLowerCase())
      )
    ) {
      styleInstructions.push(
        `Industry context: optimized for ${additionalContext.industry}`
      );
    }

    // Merge prompt keywords
    const styleKeywords = (style.promptKeywords as string[]) || [];

    // Build enhanced prompt
    const enhancedPrompt =
      basePrompt +
      '\n\nStyle requirements:\n' +
      styleInstructions.map(inst => `• ${inst}`).join('\n');

    return StyleApplicationSchema.parse({
      basePrompt,
      appliedStyle: {
        colorTone: style.colorTone || '',
        photographyStyle: style.photographyStyle || '',
        composition: style.composition || '',
      },
      styleKeywords,
      enhancedPrompt,
      styleMetadata: {
        styleId: style.id,
        styleName: style.name,
        colorGuidance: style.colorTone || '',
        photographyTips: style.photographyStyle || '',
      },
    });
  }

  async recommendStyles(
    userPrompt: string,
    brandProfile?: any,
    industryKeywords?: string[]
  ): Promise<StyleRecommendation[]> {
    const styles = await this.listStyles();
    const recommendations: StyleRecommendation[] = [];

    for (const style of styles) {
      let matchScore = 0;
      const reasoning: string[] = [];

      // Check keyword matches
      const promptLower = userPrompt.toLowerCase();
      const styleKeywords = (style.promptKeywords as string[]) || [];
      const matchingKeywords = styleKeywords.filter(kw =>
        promptLower.includes(kw.toLowerCase())
      );

      if (matchingKeywords.length > 0) {
        matchScore += matchingKeywords.length * 0.15;
        reasoning.push(
          `Matches user intent keywords: ${matchingKeywords.join(', ')}`
        );
      }

      // Check industry match
      if (industryKeywords && style.applicableIndustries) {
        const industryMatches = (style.applicableIndustries as string[]).filter(
          industryApp =>
            industryKeywords.some(userInd =>
              userInd.toLowerCase().includes(industryApp.toLowerCase()) ||
              industryApp.toLowerCase().includes(userInd.toLowerCase())
            )
        );

        if (industryMatches.length > 0) {
          matchScore += 0.25;
          reasoning.push(`Recommended for industries: ${industryMatches.join(', ')}`);
        }
      }

      // Check brand personality match
      if (brandProfile?.personality) {
        const personalityMatch = this.checkPersonalityMatch(
          style,
          brandProfile.personality
        );
        if (personalityMatch) {
          matchScore += 0.2;
          reasoning.push(
            `Aligns with brand personality: ${brandProfile.personality}`
          );
        }
      }

      // Base score for description relevance
      if (style.description) {
        const descriptionRelevance = this.calculateDescriptionRelevance(
          style.description,
          userPrompt
        );
        matchScore += descriptionRelevance * 0.1;
      }

      // Cap score at 1
      matchScore = Math.min(1, matchScore);

      // Only include if score is meaningful
      if (matchScore > 0.1) {
        recommendations.push(
          StyleRecommendationSchema.parse({
            styleId: style.id,
            styleName: style.name,
            description: style.description,
            matchScore,
            reasoning,
            applicableIndustries: style.applicableIndustries,
          })
        );
      }
    }

    // Sort by match score descending
    return recommendations.sort((a, b) => b.matchScore - a.matchScore);
  }

  private checkPersonalityMatch(style: StylePreset, personality: string): boolean {
    const personalityLower = personality.toLowerCase();
    const styleNameLower = style.name.toLowerCase();
    const descriptionLower = (style.description || '').toLowerCase();

    // Direct matches
    if (styleNameLower.includes(personalityLower)) return true;
    if (descriptionLower.includes(personalityLower)) return true;

    // Semantic matches
    const luxuryTerms = ['luxury', 'premium', 'elegant', 'sophisticated'];
    const corporateTerms = ['corporate', 'professional', 'trustworthy', 'business'];
    const modernTerms = ['modern', 'contemporary', 'trendy', 'bold'];
    const minimalTerms = ['minimal', 'clean', 'simple', 'stark'];
    const playfulTerms = ['playful', 'fun', 'energetic', 'vibrant'];

    const checkTerms = (terms: string[]) =>
      terms.some(
        term =>
          personalityLower.includes(term) &&
          (styleNameLower.includes(term) || descriptionLower.includes(term))
      );

    return (
      checkTerms(luxuryTerms) ||
      checkTerms(corporateTerms) ||
      checkTerms(modernTerms) ||
      checkTerms(minimalTerms) ||
      checkTerms(playfulTerms)
    );
  }

  private calculateDescriptionRelevance(
    description: string,
    userPrompt: string
  ): number {
    const descWords = description.toLowerCase().split(/\s+/);
    const promptWords = userPrompt.toLowerCase().split(/\s+/);

    const matches = descWords.filter(word =>
      promptWords.some(pword => pword.includes(word) && word.length > 3)
    );

    return matches.length / descWords.length;
  }

  async getStylesForIndustry(industry: string): Promise<StylePreset[]> {
    const styles = await this.listStyles();
    return styles.filter(
      style =>
        style.applicableIndustries &&
        (style.applicableIndustries as string[]).some(ind =>
          ind.toLowerCase().includes(industry.toLowerCase()) ||
          industry.toLowerCase().includes(ind.toLowerCase())
        )
    );
  }

  async getStyleMetadata(styleId: string): Promise<{
    style: StylePreset;
    usageStats: { usageCount: number; averageScore: number };
    relatedStyles: string[];
  } | null> {
    const style = await this.getStyle(styleId);
    if (!style) return null;

    // Find related styles (same industry or similar aesthetic)
    const allStyles = await this.listStyles();
    const relatedStyles = allStyles
      .filter(s => s.id !== styleId)
      .filter(s => {
        const styleIndustries = style.applicableIndustries || [];
        const otherIndustries = s.applicableIndustries || [];
        return (styleIndustries as string[]).some(ind =>
          (otherIndustries as string[]).includes(ind)
        );
      })
      .slice(0, 3)
      .map(s => s.id);

    // TODO: Query usage stats from database when tracking is implemented
    const usageStats = {
      usageCount: 0,
      averageScore: 0,
    };

    return {
      style,
      usageStats,
      relatedStyles,
    };
  }

  async getStyleComparison(
    styleIds: string[]
  ): Promise<
    Array<{
      id: string;
      name: string;
      colorTone: string | null;
      photographyStyle: string | null;
      composition: string | null;
    }>
  > {
    const styles = await Promise.all(
      styleIds.map(id => this.getStyle(id))
    );

    return styles
      .filter(Boolean)
      .map(s => ({
        id: s!.id,
        name: s!.name,
        colorTone: s!.colorTone,
        photographyStyle: s!.photographyStyle,
        composition: s!.composition,
      }));
  }

  async createCustomStyle(data: {
    name: string;
    description: string;
    colorTone: string;
    photographyStyle: string;
    composition: string;
    promptKeywords?: string[];
    applicableIndustries?: string[];
  }): Promise<StylePreset> {
    // Validate input
    if (!data.name || !data.description || !data.colorTone) {
      throw new Error('Missing required style fields');
    }

    // Generate ID from name
    const id = data.name
      .toLowerCase()
      .replace(/\s+/g, '_')
      .replace(/[^a-z0-9_]/g, '');

    // Check for duplicates
    const existing = await this.getStyle(id);
    if (existing) {
      throw new Error(`Style with id "${id}" already exists`);
    }

    // The derived id must be persisted — the duplicate check above looks styles
    // up by it, so letting Prisma default to a cuid would make that check dead.
    return this.presetService.createStylePreset({
      id,
      name: data.name,
      description: data.description,
      colorTone: data.colorTone,
      photographyStyle: data.photographyStyle,
      composition: data.composition,
      promptKeywords: data.promptKeywords || [],
      applicableIndustries: data.applicableIndustries || [],
    } as any); // 'as any': createStylePreset's type omits the id we set deliberately
  }

  getStyleDescription(style: StylePreset): {
    summary: string;
    colorPalette: string;
    targetAudiences: string;
    bestFor: string;
  } {
    return {
      summary: style.description || 'No description provided',
      colorPalette: style.colorTone || 'Various colors',
      targetAudiences: (style.applicableIndustries as string[] || []).join(', ') || 'All industries',
      bestFor: style.composition || 'Flexible composition',
    };
  }
}
