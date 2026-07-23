import { z } from 'zod';

export const FeedbackSchema = z.object({
  posterId: z.string(),
  clientId: z.string(),
  rating: z.number().min(1).max(5),
  engagementMetrics: z.object({
    views: z.number().min(0).optional(),
    clicks: z.number().min(0).optional(),
    shares: z.number().min(0).optional(),
    conversions: z.number().min(0).optional(),
  }).optional(),
  styleId: z.string().optional(),
  compositionId: z.string().optional(),
  promptKeywords: z.array(z.string()).optional(),
  usedColors: z.array(z.string().regex(/^#[0-9A-F]{6}$/i)).optional(),
  industry: z.string().optional(),
  notes: z.string().max(500).optional(),
});

export type Feedback = z.infer<typeof FeedbackSchema>;

export const LearningInsightSchema = z.object({
  id: z.string(),
  clientId: z.string(),
  type: z.enum(['style-preference', 'composition-effectiveness', 'prompt-pattern', 'color-preference']),
  metric: z.string(),
  score: z.number().min(0).max(100),
  sampleSize: z.number().min(1),
  confidence: z.number().min(0).max(1),
  recommendation: z.string(),
  timestamp: z.date(),
});

export type LearningInsight = z.infer<typeof LearningInsightSchema>;

interface StylePerformance {
  styleId: string;
  totalFeedback: number;
  avgRating: number;
  avgEngagement: number;
  trend: 'up' | 'down' | 'stable';
}

interface CompositionPerformance {
  compositionId: string;
  totalFeedback: number;
  avgRating: number;
  avgEngagement: number;
  trend: 'up' | 'down' | 'stable';
}

interface PromptPattern {
  keywords: string[];
  frequency: number;
  avgRating: number;
  effectiveness: number;
}

export class LearningEngineService {
  private feedbackStore: Map<string, Feedback[]> = new Map();
  private insightStore: Map<string, LearningInsight[]> = new Map();

  async recordFeedback(feedback: Feedback): Promise<{ success: boolean; feedbackId: string }> {
    try {
      FeedbackSchema.parse(feedback);

      const feedbackId = `feedback_${Date.now()}_${Math.random().toString(36).substring(7)}`;
      const clientFeedback = this.feedbackStore.get(feedback.clientId) || [];
      clientFeedback.push(feedback);
      this.feedbackStore.set(feedback.clientId, clientFeedback);

      // Trigger insight generation after collecting feedback
      await this.generateInsights(feedback.clientId);

      return { success: true, feedbackId };
    } catch (error) {
      throw new Error(`Failed to record feedback: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async getStylePreferences(clientId: string): Promise<StylePerformance[]> {
    const feedbacks = this.feedbackStore.get(clientId) || [];
    const styleMap = new Map<string, { ratings: number[]; engagement: number[] }>();

    for (const feedback of feedbacks) {
      if (!feedback.styleId) continue;

      if (!styleMap.has(feedback.styleId)) {
        styleMap.set(feedback.styleId, { ratings: [], engagement: [] });
      }

      const data = styleMap.get(feedback.styleId)!;
      data.ratings.push(feedback.rating);

      if (feedback.engagementMetrics) {
        const engagementScore =
          ((feedback.engagementMetrics.views || 0) * 0.2 +
            (feedback.engagementMetrics.clicks || 0) * 0.3 +
            (feedback.engagementMetrics.shares || 0) * 0.3 +
            (feedback.engagementMetrics.conversions || 0) * 0.2) /
          Math.max(1, feedback.engagementMetrics.views || 1);
        data.engagement.push(engagementScore);
      }
    }

    const preferences: StylePerformance[] = [];

    for (const [styleId, data] of styleMap.entries()) {
      const avgRating = data.ratings.length > 0 ? data.ratings.reduce((a, b) => a + b, 0) / data.ratings.length : 0;
      const avgEngagement =
        data.engagement.length > 0 ? data.engagement.reduce((a, b) => a + b, 0) / data.engagement.length : 0;

      const trend = this.calculateTrend(data.ratings);

      preferences.push({
        styleId,
        totalFeedback: data.ratings.length,
        avgRating: Math.round(avgRating * 10) / 10,
        avgEngagement: Math.round(avgEngagement * 100) / 100,
        trend,
      });
    }

    return preferences.sort((a, b) => b.avgRating - a.avgRating);
  }

  async getCompositionInsights(clientId: string): Promise<CompositionPerformance[]> {
    const feedbacks = this.feedbackStore.get(clientId) || [];
    const compositionMap = new Map<string, { ratings: number[]; engagement: number[] }>();

    for (const feedback of feedbacks) {
      if (!feedback.compositionId) continue;

      if (!compositionMap.has(feedback.compositionId)) {
        compositionMap.set(feedback.compositionId, { ratings: [], engagement: [] });
      }

      const data = compositionMap.get(feedback.compositionId)!;
      data.ratings.push(feedback.rating);

      if (feedback.engagementMetrics) {
        const engagementScore =
          (feedback.engagementMetrics.clicks || 0) + (feedback.engagementMetrics.conversions || 0) * 2;
        data.engagement.push(engagementScore);
      }
    }

    const insights: CompositionPerformance[] = [];

    for (const [compositionId, data] of compositionMap.entries()) {
      const avgRating = data.ratings.length > 0 ? data.ratings.reduce((a, b) => a + b, 0) / data.ratings.length : 0;
      const avgEngagement =
        data.engagement.length > 0 ? data.engagement.reduce((a, b) => a + b, 0) / data.engagement.length : 0;

      const trend = this.calculateTrend(data.ratings);

      insights.push({
        compositionId,
        totalFeedback: data.ratings.length,
        avgRating: Math.round(avgRating * 10) / 10,
        avgEngagement: Math.round(avgEngagement * 100) / 100,
        trend,
      });
    }

    return insights.sort((a, b) => b.avgRating - a.avgRating);
  }

  async getPromptPatterns(clientId: string): Promise<PromptPattern[]> {
    const feedbacks = this.feedbackStore.get(clientId) || [];
    const keywordMap = new Map<string, { count: number; ratings: number[] }>();

    for (const feedback of feedbacks) {
      if (!feedback.promptKeywords) continue;

      for (const keyword of feedback.promptKeywords) {
        if (!keywordMap.has(keyword)) {
          keywordMap.set(keyword, { count: 0, ratings: [] });
        }

        const data = keywordMap.get(keyword)!;
        data.count++;
        data.ratings.push(feedback.rating);
      }
    }

    const patterns: PromptPattern[] = [];

    for (const [keyword, data] of keywordMap.entries()) {
      if (data.count < 2) continue; // Need at least 2 occurrences

      const avgRating = data.ratings.reduce((a, b) => a + b, 0) / data.ratings.length;
      const effectiveness = (avgRating / 5) * 100;

      patterns.push({
        keywords: [keyword],
        frequency: data.count,
        avgRating: Math.round(avgRating * 10) / 10,
        effectiveness: Math.round(effectiveness),
      });
    }

    return patterns.sort((a, b) => b.effectiveness - a.effectiveness);
  }

  async getColorPreferences(clientId: string): Promise<Array<{ color: string; score: number; frequency: number }>> {
    const feedbacks = this.feedbackStore.get(clientId) || [];
    const colorMap = new Map<string, { count: number; ratings: number[] }>();

    for (const feedback of feedbacks) {
      if (!feedback.usedColors) continue;

      for (const color of feedback.usedColors) {
        if (!colorMap.has(color)) {
          colorMap.set(color, { count: 0, ratings: [] });
        }

        const data = colorMap.get(color)!;
        data.count++;
        data.ratings.push(feedback.rating);
      }
    }

    const preferences: Array<{ color: string; score: number; frequency: number }> = [];

    for (const [color, data] of colorMap.entries()) {
      if (data.count < 2) continue;

      const score = (data.ratings.reduce((a, b) => a + b, 0) / data.ratings.length / 5) * 100;

      preferences.push({
        color,
        score: Math.round(score),
        frequency: data.count,
      });
    }

    return preferences.sort((a, b) => b.score - a.score);
  }

  async generateInsights(clientId: string): Promise<LearningInsight[]> {
    const insights: LearningInsight[] = [];

    // Generate style insights
    const stylePreferences = await this.getStylePreferences(clientId);
    if (stylePreferences.length > 0) {
      const topStyle = stylePreferences[0];
      if (topStyle.avgRating >= 4.0 && topStyle.totalFeedback >= 3) {
        insights.push({
          id: `insight_${Date.now()}_1`,
          clientId,
          type: 'style-preference',
          metric: topStyle.styleId,
          score: topStyle.avgRating * 20,
          sampleSize: topStyle.totalFeedback,
          confidence: Math.min(0.95, topStyle.totalFeedback / 10),
          recommendation: `Your audience strongly prefers ${topStyle.styleId} style. Consider using it for similar content.`,
          timestamp: new Date(),
        });
      }
    }

    // Generate composition insights
    const compositionInsights = await this.getCompositionInsights(clientId);
    if (compositionInsights.length > 0) {
      const topComposition = compositionInsights[0];
      if (topComposition.avgRating >= 4.0 && topComposition.totalFeedback >= 3) {
        insights.push({
          id: `insight_${Date.now()}_2`,
          clientId,
          type: 'composition-effectiveness',
          metric: topComposition.compositionId,
          score: topComposition.avgRating * 20,
          sampleSize: topComposition.totalFeedback,
          confidence: Math.min(0.95, topComposition.totalFeedback / 10),
          recommendation: `${topComposition.compositionId} composition consistently drives engagement. Recommended for high-impact campaigns.`,
          timestamp: new Date(),
        });
      }
    }

    // Generate prompt pattern insights
    const promptPatterns = await this.getPromptPatterns(clientId);
    if (promptPatterns.length > 0) {
      const topPattern = promptPatterns[0];
      if (topPattern.effectiveness >= 80 && topPattern.frequency >= 3) {
        insights.push({
          id: `insight_${Date.now()}_3`,
          clientId,
          type: 'prompt-pattern',
          metric: topPattern.keywords.join(', '),
          score: topPattern.effectiveness,
          sampleSize: topPattern.frequency,
          confidence: Math.min(0.95, topPattern.frequency / 10),
          recommendation: `The prompt pattern "${topPattern.keywords.join(', ')}" shows strong performance. Use it in future generations.`,
          timestamp: new Date(),
        });
      }
    }

    // Generate color insights
    const colorPreferences = await this.getColorPreferences(clientId);
    if (colorPreferences.length > 0) {
      const topColor = colorPreferences[0];
      if (topColor.score >= 75 && topColor.frequency >= 3) {
        insights.push({
          id: `insight_${Date.now()}_4`,
          clientId,
          type: 'color-preference',
          metric: topColor.color,
          score: topColor.score,
          sampleSize: topColor.frequency,
          confidence: Math.min(0.95, topColor.frequency / 10),
          recommendation: `Color ${topColor.color} performs exceptionally well with your audience. Prioritize it in design choices.`,
          timestamp: new Date(),
        });
      }
    }

    // Store insights
    const existingInsights = this.insightStore.get(clientId) || [];
    this.insightStore.set(clientId, [...existingInsights, ...insights]);

    return insights;
  }

  async getLatestInsights(clientId: string, limit: number = 10): Promise<LearningInsight[]> {
    const insights = this.insightStore.get(clientId) || [];
    return insights.slice(-limit).reverse();
  }

  async getInsightsByType(clientId: string, type: LearningInsight['type']): Promise<LearningInsight[]> {
    const insights = this.insightStore.get(clientId) || [];
    return insights.filter((i) => i.type === type).sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  async getPerformanceTrends(
    clientId: string,
  ): Promise<{
    overallTrend: 'improving' | 'declining' | 'stable';
    avgRating: number;
    totalFeedback: number;
    recommendation: string;
  }> {
    const feedbacks = this.feedbackStore.get(clientId) || [];

    if (feedbacks.length === 0) {
      return {
        overallTrend: 'stable',
        avgRating: 0,
        totalFeedback: 0,
        recommendation: 'No feedback data yet. Start collecting ratings to see performance trends.',
      };
    }

    const recentFeedbacks = feedbacks.slice(-10);
    const olderFeedbacks = feedbacks.slice(-20, -10);

    const recentAvg =
      recentFeedbacks.length > 0 ? recentFeedbacks.reduce((a, b) => a + b.rating, 0) / recentFeedbacks.length : 0;
    const olderAvg = olderFeedbacks.length > 0 ? olderFeedbacks.reduce((a, b) => a + b.rating, 0) / olderFeedbacks.length : 0;

    let overallTrend: 'improving' | 'declining' | 'stable' = 'stable';
    if (recentAvg > olderAvg + 0.3) overallTrend = 'improving';
    else if (recentAvg < olderAvg - 0.3) overallTrend = 'declining';

    const avgRating = feedbacks.reduce((a, b) => a + b.rating, 0) / feedbacks.length;
    const recommendation = this.generatePerformanceRecommendation(overallTrend, avgRating, feedbacks);

    return {
      overallTrend,
      avgRating: Math.round(avgRating * 10) / 10,
      totalFeedback: feedbacks.length,
      recommendation,
    };
  }

  private calculateTrend(ratings: number[]): 'up' | 'down' | 'stable' {
    if (ratings.length < 2) return 'stable';

    const recent = ratings.slice(-Math.ceil(ratings.length / 2));
    const older = ratings.slice(0, Math.floor(ratings.length / 2));

    const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length;
    const olderAvg = older.reduce((a, b) => a + b, 0) / older.length;

    if (recentAvg > olderAvg + 0.3) return 'up';
    if (recentAvg < olderAvg - 0.3) return 'down';
    return 'stable';
  }

  private generatePerformanceRecommendation(trend: string, avgRating: number, feedbacks: Feedback[]): string {
    if (avgRating >= 4.5) {
      return 'Excellent performance! Continue current strategy while testing new variations.';
    }

    if (avgRating >= 4.0) {
      return 'Good performance. Focus on consistency and gathering more feedback for insights.';
    }

    if (avgRating >= 3.0) {
      return 'Moderate performance. Review low-rated campaigns and apply learnings to future ones.';
    }

    return 'Performance needs improvement. Analyze feedback patterns and try different styles/compositions.';
  }
}
