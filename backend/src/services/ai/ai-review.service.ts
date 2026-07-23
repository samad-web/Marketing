import { z } from 'zod';

export const ReviewCriteriaSchema = z.object({
  brandDescription: z.string().min(10),
  brandColors: z.array(z.string().regex(/^#[0-9A-F]{6}$/i)).min(1),
  industry: z.string().min(3),
  targetAudience: z.string().min(5),
  imageUrl: z.string().url().optional(),
  imageBuffer: z.instanceof(Buffer).optional(),
  posterText: z.array(z.object({
    content: z.string(),
    position: z.string(),
  })).optional(),
  style: z.string().optional(),
  composition: z.string().optional(),
});

export type ReviewCriteria = z.infer<typeof ReviewCriteriaSchema>;

export const ReviewResultSchema = z.object({
  overallScore: z.number().min(0).max(100),
  consistency: z.object({
    score: z.number().min(0).max(100),
    issues: z.array(z.string()),
    suggestions: z.array(z.string()),
  }),
  marketing: z.object({
    score: z.number().min(0).max(100),
    strengths: z.array(z.string()),
    weaknesses: z.array(z.string()),
    recommendations: z.array(z.string()),
  }),
  relevance: z.object({
    score: z.number().min(0).max(100),
    alignmentFactors: z.array(z.string()),
    gaps: z.array(z.string()),
    improvements: z.array(z.string()),
  }),
  verdict: z.enum(['approved', 'needs-revision', 'rejected']),
  feedback: z.array(z.object({
    category: z.enum(['brand', 'marketing', 'industry', 'composition', 'text']),
    priority: z.enum(['high', 'medium', 'low']),
    message: z.string(),
  })),
  timestamp: z.date(),
});

export type ReviewResult = z.infer<typeof ReviewResultSchema>;

export class AIReviewService {
  async reviewPoster(criteria: ReviewCriteria): Promise<ReviewResult> {
    try {
      ReviewCriteriaSchema.parse(criteria);

      const consistencyReview = this.reviewBrandConsistency(criteria);
      const marketingReview = this.reviewMarketingSuitability(criteria);
      const relevanceReview = this.reviewIndustryRelevance(criteria);

      const avgScore = (consistencyReview.score + marketingReview.score + relevanceReview.score) / 3;
      const verdict = this.determineVerdict(avgScore, consistencyReview, marketingReview, relevanceReview);

      const feedback = this.compileFeedback(consistencyReview, marketingReview, relevanceReview);

      return {
        overallScore: Math.round(avgScore),
        consistency: consistencyReview,
        marketing: marketingReview,
        relevance: relevanceReview,
        verdict,
        feedback,
        timestamp: new Date(),
      };
    } catch (error) {
      throw new Error(`AI review failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private reviewBrandConsistency(criteria: ReviewCriteria): {
    score: number;
    issues: string[];
    suggestions: string[];
  } {
    const issues: string[] = [];
    const suggestions: string[] = [];
    let score = 100;

    // Analyze text alignment with brand
    if (criteria.posterText && criteria.posterText.length > 0) {
      const textContent = criteria.posterText.map((t) => t.content.toLowerCase()).join(' ');

      // Check for brand-relevant keywords
      const hasIndustryKeywords = this.checkKeywordPresence(textContent, criteria.industry);
      if (!hasIndustryKeywords) {
        issues.push('Text does not contain industry-specific keywords');
        score -= 15;
        suggestions.push('Include industry-relevant keywords in poster text');
      }

      // Check text clarity
      if (criteria.posterText.some((t) => t.content.length > 100)) {
        issues.push('Text might be too long for quick comprehension');
        score -= 10;
        suggestions.push('Shorten text to 1-3 lines for better impact');
      }

      // Check text positioning
      const topBottomTexts = criteria.posterText.filter((t) => ['top', 'bottom'].includes(t.position)).length;
      if (topBottomTexts === 0) {
        issues.push('No text in prominent positions (top/bottom)');
        score -= 8;
        suggestions.push('Position main message in top or bottom area');
      }
    }

    // Color consistency check (heuristic)
    if (criteria.brandColors.length > 0) {
      const colorSaturation = this.analyzeColorSaturation(criteria.brandColors);
      if (colorSaturation.hasLowContrast) {
        issues.push('Brand colors may have low contrast with background');
        score -= 12;
        suggestions.push('Ensure sufficient contrast between text/logo and background');
      }
    }

    return {
      score: Math.max(0, score),
      issues,
      suggestions,
    };
  }

  private reviewMarketingSuitability(criteria: ReviewCriteria): {
    score: number;
    strengths: string[];
    weaknesses: string[];
    recommendations: string[];
  } {
    const strengths: string[] = [];
    const weaknesses: string[] = [];
    const recommendations: string[] = [];
    let score = 100;

    // Target audience alignment
    if (criteria.targetAudience) {
      const audienceLength = criteria.targetAudience.split(' ').length;
      if (audienceLength < 3) {
        weaknesses.push('Target audience description is too vague');
        score -= 10;
        recommendations.push('Provide more detailed target audience information');
      } else {
        strengths.push('Clear target audience definition');
      }
    }

    // Style-industry fit
    if (criteria.style && criteria.industry) {
      const isGoodFit = this.isStyleIndustryMatch(criteria.style, criteria.industry);
      if (isGoodFit) {
        strengths.push('Visual style aligns well with industry expectations');
      } else {
        weaknesses.push('Visual style may not match industry norms');
        score -= 15;
        recommendations.push(`Consider a ${this.suggestStyleForIndustry(criteria.industry)} style for better market fit`);
      }
    }

    // Composition effectiveness
    if (criteria.composition) {
      const isEffective = this.isCompositionEffective(criteria.composition);
      if (isEffective) {
        strengths.push('Layout guides eye to key message');
      } else {
        weaknesses.push('Layout may not effectively guide viewer attention');
        score -= 12;
        recommendations.push('Use a composition that draws attention to main message');
      }
    }

    // Text marketing power
    if (criteria.posterText && criteria.posterText.length > 0) {
      const hasCallToAction = criteria.posterText.some((t) =>
        /call|contact|learn|discover|explore|join|start/i.test(t.content),
      );
      if (hasCallToAction) {
        strengths.push('Includes clear call-to-action');
      } else {
        weaknesses.push('Missing explicit call-to-action');
        score -= 8;
        recommendations.push('Add a clear call-to-action (e.g., "Learn More", "Contact Us")');
      }
    }

    return {
      score: Math.max(0, score),
      strengths,
      weaknesses,
      recommendations,
    };
  }

  private reviewIndustryRelevance(criteria: ReviewCriteria): {
    score: number;
    alignmentFactors: string[];
    gaps: string[];
    improvements: string[];
  } {
    const alignmentFactors: string[] = [];
    const gaps: string[] = [];
    const improvements: string[] = [];
    let score = 100;

    // Industry classification
    const industryProfile = this.getIndustryProfile(criteria.industry);

    // Check brand description alignment
    if (criteria.brandDescription) {
      const descriptionLower = criteria.brandDescription.toLowerCase();
      const industryKeywords = industryProfile.keywords;

      const matchingKeywords = industryKeywords.filter((kw) => descriptionLower.includes(kw));
      if (matchingKeywords.length > 0) {
        alignmentFactors.push(`Brand mentions ${matchingKeywords.length} industry-relevant terms`);
      } else {
        gaps.push('Brand description lacks industry-specific terminology');
        score -= 10;
      }
    }

    // Check audience alignment
    if (criteria.targetAudience) {
      const audienceLower = criteria.targetAudience.toLowerCase();
      const expectedAudience = industryProfile.typicalAudience;

      const audienceMatch = expectedAudience.some((aud) => audienceLower.includes(aud));
      if (audienceMatch) {
        alignmentFactors.push('Target audience matches industry expectations');
      } else {
        gaps.push('Target audience may not be typical for this industry');
        score -= 8;
        improvements.push(`Consider targeting ${expectedAudience.join(', ')} for this industry`);
      }
    }

    // Check visual style appropriateness
    if (criteria.style) {
      const styleProfile = this.getStyleProfile(criteria.style);
      const isAppropriate = styleProfile.industries.includes(criteria.industry);
      if (isAppropriate) {
        alignmentFactors.push(`${criteria.style} style is well-suited for ${criteria.industry}`);
      } else {
        gaps.push(`${criteria.style} style may not be optimal for ${criteria.industry}`);
        score -= 12;
        improvements.push(`Recommend ${styleProfile.industries[0]} style alternatives`);
      }
    }

    // Check composition type
    if (criteria.composition) {
      const isCompositionAppropriate = this.isCompositionAppropriateForIndustry(
        criteria.composition,
        criteria.industry,
      );
      if (isCompositionAppropriate) {
        alignmentFactors.push('Composition type fits industry requirements');
      } else {
        gaps.push('Composition may not be ideal for industry standards');
        score -= 10;
      }
    }

    return {
      score: Math.max(0, score),
      alignmentFactors,
      gaps,
      improvements,
    };
  }

  private determineVerdict(
    score: number,
    consistency: any,
    marketing: any,
    relevance: any,
  ): 'approved' | 'needs-revision' | 'rejected' {
    // Approved: score >= 80 and no critical issues
    if (score >= 80 && consistency.issues.length <= 1 && marketing.weaknesses.length <= 1) {
      return 'approved';
    }

    // Rejected: score < 50 or multiple critical issues
    if (score < 50 || (consistency.issues.length >= 3 && marketing.weaknesses.length >= 3)) {
      return 'rejected';
    }

    // Needs revision: everything else
    return 'needs-revision';
  }

  private compileFeedback(consistency: any, marketing: any, relevance: any): Array<{
    category: 'brand' | 'marketing' | 'industry' | 'composition' | 'text';
    priority: 'high' | 'medium' | 'low';
    message: string;
  }> {
    const feedback: Array<{
      category: 'brand' | 'marketing' | 'industry' | 'composition' | 'text';
      priority: 'high' | 'medium' | 'low';
      message: string;
    }> = [];

    // Add consistency feedback
    consistency.issues.forEach((issue: string) => {
      feedback.push({
        category: 'brand' as const,
        priority: 'high' as const,
        message: issue,
      });
    });

    consistency.suggestions.forEach((suggestion: string) => {
      feedback.push({
        category: 'brand' as const,
        priority: 'medium' as const,
        message: suggestion,
      });
    });

    // Add marketing feedback
    marketing.weaknesses.forEach((weakness: string) => {
      feedback.push({
        category: 'marketing' as const,
        priority: 'high' as const,
        message: weakness,
      });
    });

    marketing.recommendations.forEach((rec: string) => {
      feedback.push({
        category: 'marketing' as const,
        priority: 'medium' as const,
        message: rec,
      });
    });

    // Add relevance feedback
    relevance.gaps.forEach((gap: string) => {
      feedback.push({
        category: 'industry' as const,
        priority: 'medium' as const,
        message: gap,
      });
    });

    relevance.improvements.forEach((imp: string) => {
      feedback.push({
        category: 'industry' as const,
        priority: 'low' as const,
        message: imp,
      });
    });

    return feedback;
  }

  private checkKeywordPresence(text: string, industry: string): boolean {
    const industryProfile = this.getIndustryProfile(industry);
    return industryProfile.keywords.some((kw) => text.includes(kw.toLowerCase()));
  }

  private analyzeColorSaturation(colors: string[]): { hasLowContrast: boolean } {
    // Simple luminance-based contrast analysis
    const luminances = colors.map((color) => {
      const hex = color.replace('#', '');
      const r = parseInt(hex.substring(0, 2), 16) / 255;
      const g = parseInt(hex.substring(2, 4), 16) / 255;
      const b = parseInt(hex.substring(4, 6), 16) / 255;

      return 0.299 * r + 0.587 * g + 0.114 * b;
    });

    const maxLuminance = Math.max(...luminances);
    const minLuminance = Math.min(...luminances);
    const contrast = (maxLuminance + 0.05) / (minLuminance + 0.05);

    return { hasLowContrast: contrast < 3 };
  }

  private isStyleIndustryMatch(style: string, industry: string): boolean {
    const styleProfile = this.getStyleProfile(style);
    return styleProfile.industries.includes(industry);
  }

  private suggestStyleForIndustry(industry: string): string {
    const suggestions: Record<string, string> = {
      tech: 'Modern',
      finance: 'Corporate',
      fashion: 'Elegant',
      food: 'Playful',
      health: 'Minimal',
      real_estate: 'Premium',
      education: 'Editorial',
      manufacturing: 'Industrial',
    };
    return suggestions[industry.toLowerCase()] || 'Professional';
  }

  private isCompositionEffective(composition: string): boolean {
    const effective = ['Grid', 'Rule of Thirds', 'Asymmetric', 'Hero Image', 'Split Screen'];
    return effective.includes(composition);
  }

  private getIndustryProfile(industry: string): {
    keywords: string[];
    typicalAudience: string[];
  } {
    const profiles: Record<string, { keywords: string[]; typicalAudience: string[] }> = {
      tech: {
        keywords: ['software', 'digital', 'innovation', 'technology', 'app', 'development'],
        typicalAudience: ['developers', 'tech enthusiasts', 'startups', 'enterprises'],
      },
      finance: {
        keywords: ['investment', 'wealth', 'financial', 'banking', 'trading', 'portfolio'],
        typicalAudience: ['investors', 'business owners', 'high-net-worth', 'professionals'],
      },
      fashion: {
        keywords: ['style', 'trend', 'designer', 'collection', 'fashion', 'boutique'],
        typicalAudience: ['fashionistas', 'influencers', 'trendsetter', 'millennials'],
      },
      food: {
        keywords: ['delicious', 'fresh', 'organic', 'recipe', 'cuisine', 'restaurant'],
        typicalAudience: ['foodies', 'families', 'food lovers', 'health conscious'],
      },
      health: {
        keywords: ['wellness', 'healthy', 'fitness', 'nutrition', 'medical', 'care'],
        typicalAudience: ['patients', 'fitness enthusiasts', 'health-conscious', 'seniors'],
      },
      real_estate: {
        keywords: ['property', 'estate', 'luxury', 'home', 'investment', 'apartment'],
        typicalAudience: ['homebuyers', 'investors', 'developers', 'high-net-worth'],
      },
      education: {
        keywords: ['learn', 'course', 'student', 'education', 'university', 'skill'],
        typicalAudience: ['students', 'professionals', 'parents', 'educators'],
      },
      manufacturing: {
        keywords: ['industrial', 'production', 'manufacturing', 'supply', 'equipment'],
        typicalAudience: ['businesses', 'enterprises', 'suppliers', 'contractors'],
      },
    };

    return profiles[industry.toLowerCase()] || { keywords: [], typicalAudience: [] };
  }

  private getStyleProfile(style: string): { industries: string[] } {
    const profiles: Record<string, { industries: string[] }> = {
      luxury: { industries: ['fashion', 'real_estate', 'finance', 'automotive'] },
      premium: { industries: ['finance', 'real_estate', 'luxury_goods', 'hospitality'] },
      corporate: { industries: ['finance', 'tech', 'manufacturing', 'education'] },
      minimal: { industries: ['tech', 'health', 'fashion', 'design'] },
      editorial: { industries: ['media', 'education', 'publishing', 'lifestyle'] },
      industrial: { industries: ['manufacturing', 'construction', 'automotive', 'tech'] },
      elegant: { industries: ['fashion', 'real_estate', 'hospitality', 'beauty'] },
      modern: { industries: ['tech', 'startup', 'fashion', 'health'] },
      playful: { industries: ['food', 'kids', 'entertainment', 'lifestyle'] },
    };

    return profiles[style.toLowerCase()] || { industries: [] };
  }

  private isCompositionAppropriateForIndustry(composition: string, industry: string): boolean {
    const appropriateness: Record<string, string[]> = {
      'Tech': ['Asymmetric', 'Grid', 'Hero Image'],
      'Finance': ['Rule of Thirds', 'Symmetry', 'Grid'],
      'Fashion': ['Asymmetric', 'Split Screen', 'Hero Image'],
      'Food': ['Hero Image', 'Grid', 'Playful'],
      'Health': ['Minimal', 'Rule of Thirds', 'Symmetry'],
      'RealEstate': ['Hero Image', 'Split Screen', 'Grid'],
      'Education': ['Grid', 'Rule of Thirds', 'Editorial'],
      'Manufacturing': ['Industrial', 'Grid', 'Symmetry'],
    };

    const industryKey = Object.keys(appropriateness).find((key) => industry.toLowerCase().includes(key.toLowerCase()));
    if (!industryKey) return true;

    return appropriateness[industryKey].includes(composition);
  }
}
