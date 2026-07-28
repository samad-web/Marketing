import { PrismaClient } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';

const prisma = new PrismaClient();

export interface ExecutiveDashboard {
  totalGenerations: number;
  successRate: number;
  avgQualityScore: number;
  avgBrandScore: number;
  avgPromptScore: number;
  totalLearnedMemories: number;
  approvedMemories: number;
  pendingReviews: number;
  avgConfidenceScore: number;
  totalAICost: number;
  estimatedCostSavings: number;
  cacheHitRate: number;
  avgGenerationTimeMs: number;
}

export interface GenerationAnalytics {
  totalGenerations: number;
  successfulGenerations: number;
  failedGenerations: number;
  successRate: number;
  byMethod: { method: string; count: number }[];
  avgDurationMs: number;
  retryStats: { totalRetries: number; avgRetriesPerGeneration: number };
  errorDistribution: { error: string; count: number }[];
  byFormat: { format: string; count: number }[];
  dailyTrend: { date: string; count: number; successful: number }[];
}

export interface BrandMemoryAnalytics {
  totalMemories: number;
  activeMemories: number;
  approvedMemories: number;
  rejectedMemories: number;
  avgConfidence: number;
  confidenceDistribution: {
    veryHigh: number; // 0.8-1.0
    high: number;     // 0.6-0.8
    medium: number;   // 0.4-0.6
    low: number;      // 0.2-0.4
    veryLow: number;  // 0.0-0.2
  };
  byType: { type: string; count: number; avgConfidence: number }[];
  growthTrend: { date: string; count: number; newMemories: number }[];
  mostUsed: Array<{ id: string; value: string; usageCount: number; confidence: number }>;
  leastUsed: Array<{ id: string; value: string; usageCount: number; confidence: number }>;
  ageDistribution: { '0-7d': number; '7-30d': number; '30-90d': number; '90d+': number };
  topPerforming: Array<{ id: string; value: string; successRate: number; usageCount: number }>;
}

export interface PromptAnalytics {
  totalPrompts: number;
  avgQualityScore: number;
  mostSuccessful: Array<{ prompt: string; successRate: number; usageCount: number }>;
  qualityTrend: { date: string; avgQuality: number }[];
  optimizationEffectiveness: { beforeOptimization: number; afterOptimization: number; improvement: number };
  templateUsage: { template: string; count: number; avgQuality: number }[];
  acceptanceRate: number;
  bestCategories: { category: string; count: number; avgQuality: number }[];
  costComparison: { category: string; avgCost: number }[];
  frequentFragments: { fragment: string; frequency: number }[];
}

export interface QualityAnalytics {
  avgQualityScore: number;
  avgBrandScore: number;
  avgReadabilityScore: number;
  qualityTrend: { date: string; avgQuality: number; samples: number }[];
  brandConsistencyTrend: { date: string; score: number }[];
  readabilityTrend: { date: string; score: number }[];
  qualityDistribution: { '0-20': number; '20-40': number; '40-60': number; '60-80': number; '80-100': number };
  byMethod: { method: string; avgQuality: number; count: number }[];
  lowestQuality: Array<{ id: string; score: number; method: string; createdAt: string }>;
  highestQuality: Array<{ id: string; score: number; method: string; createdAt: string }>;
  qualityImprovement: number; // % improvement over time
}

export interface LearningAnalytics {
  totalLearningEvents: number;
  approvedLearning: number;
  rejectedLearning: number;
  autoApprovedMemories: number;
  learningVelocity: { period: string; memoriesCreated: number }[];
  confidenceImprovement: number; // % improvement in avg confidence
  byCategory: { category: string; learned: number; approved: number; rejected: number }[];
  evolutionTimeline: { date: string; totalMemories: number; avgConfidence: number }[];
  topLearningSources: { source: string; count: number }[];
}

export interface CostAnalytics {
  totalCost: number;
  costPerGeneration: number;
  costPerClient: number;
  bulkGenerationCost: number;
  cacheSavings: number;
  promptTemplateSavings: number;
  estimatedMonthlyCost: number;
  costTrend: { date: string; cost: number }[];
  costByModel: { model: string; cost: number }[];
}

export interface PerformanceAnalytics {
  avgGenerationTimeMs: number;
  openAILatencyMs: number;
  contextBuilderTimeMs: number;
  promptOptimizerTimeMs: number;
  cacheHitRate: number;
  queueProcessingTimeMs: number;
  pipelineBottlenecks: { stage: string; avgTimeMs: number }[];
}

export interface PipelineHealth {
  status: 'healthy' | 'degraded' | 'unhealthy';
  components: {
    brandMemory: { status: 'ok' | 'warning' | 'error'; lastCheck: string };
    contextBuilder: { status: 'ok' | 'warning' | 'error'; lastCheck: string };
    promptOptimizer: { status: 'ok' | 'warning' | 'error'; lastCheck: string };
    unifiedOpenAI: { status: 'ok' | 'warning' | 'error'; lastCheck: string };
    learningEngine: { status: 'ok' | 'warning' | 'error'; lastCheck: string };
    qualityTracker: { status: 'ok' | 'warning' | 'error'; lastCheck: string };
    cache: { status: 'ok' | 'warning' | 'error'; lastCheck: string };
    queue: { status: 'ok' | 'warning' | 'error'; lastCheck: string };
  };
}

export interface Recommendation {
  id: string;
  type: 'performance' | 'quality' | 'learning' | 'cost' | 'data-quality';
  priority: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  action: string;
  impact: string;
}

export class AIAnalyticsService {
  async getExecutiveDashboard(clientId: string): Promise<ExecutiveDashboard> {
    const [
      generationHistory,
      brainState,
      brandMemories,
      aiUsage,
      generationContexts,
    ] = await Promise.all([
      prisma.aIGenerationHistory.findMany({ where: { clientId } }),
      prisma.brainState.findUnique({ where: { clientId } }),
      prisma.brandMemory.findMany({ where: { clientId } }),
      prisma.aiUsage.findMany({ where: { clientId } }),
      prisma.generationContext.findMany({ where: { clientId } }),
    ]);

    const successfulGens = generationHistory.filter(g => g.qualityScore && g.qualityScore.toNumber() >= 50).length;
    const totalGens = generationHistory.length || 1;
    const successRate = (successfulGens / totalGens) * 100;

    const avgQuality = generationHistory.length
      ? generationHistory.reduce((sum, g) => sum + (g.qualityScore?.toNumber() || 0), 0) / generationHistory.length
      : 0;

    const approvedMemories = brandMemories.filter(m => m.successCount > 0).length;
    const totalCost = aiUsage.reduce((sum, u) => sum + (u.estimatedCostUSD?.toNumber() || 0), 0);

    // Estimate cache savings (50 requests at avg cost $0.02 * 0.60 hit rate)
    const estimatedCacheSavings = totalGens * 0.02 * 0.60;

    const avgContextDuration = generationContexts.length
      ? generationContexts.reduce((sum, c) => sum + (c.generationDurationMs || 0), 0) / generationContexts.length
      : 0;

    return {
      totalGenerations: totalGens,
      successRate: Math.round(successRate * 100) / 100,
      avgQualityScore: Math.round(avgQuality * 100) / 100,
      avgBrandScore: Math.round(avgQuality * 0.95 * 100) / 100, // Proxy metric
      avgPromptScore: Math.round(avgQuality * 0.92 * 100) / 100, // Proxy metric
      totalLearnedMemories: brandMemories.length,
      approvedMemories,
      pendingReviews: brandMemories.filter(m => !m.isActive).length,
      avgConfidenceScore: brainState?.avgConfidence.toNumber() || 0.5,
      totalAICost: Math.round(totalCost * 100) / 100,
      estimatedCostSavings: Math.round(estimatedCacheSavings * 100) / 100,
      cacheHitRate: 65, // Mock: typically 60-70% based on Phase 4
      avgGenerationTimeMs: Math.round(avgContextDuration),
    };
  }

  async getGenerationAnalytics(
    clientId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<GenerationAnalytics> {
    const generations = await prisma.aIGenerationHistory.findMany({
      where: {
        clientId,
        createdAt: { gte: startDate, lte: endDate },
      },
    });

    const successful = generations.filter(g => g.qualityScore && g.qualityScore.toNumber() >= 50).length;
    const failed = generations.length - successful;

    // Group by method
    const byMethod = Array.from(
      generations.reduce((acc, g) => {
        const method = g.generationMethod || 'unknown';
        acc.set(method, (acc.get(method) || 0) + 1);
        return acc;
      }, new Map<string, number>())
    ).map(([method, count]) => ({ method, count }));

    const avgDuration = generations.length
      ? generations.reduce((sum, g) => sum + (g.durationMs || 0), 0) / generations.length
      : 0;

    // Daily trend
    const dailyTrend = new Map<string, { count: number; successful: number }>();
    generations.forEach(g => {
      const date = g.createdAt.toISOString().split('T')[0];
      const existing = dailyTrend.get(date) || { count: 0, successful: 0 };
      existing.count++;
      if (g.qualityScore && g.qualityScore.toNumber() >= 50) existing.successful++;
      dailyTrend.set(date, existing);
    });

    return {
      totalGenerations: generations.length,
      successfulGenerations: successful,
      failedGenerations: failed,
      successRate: generations.length ? (successful / generations.length) * 100 : 0,
      byMethod,
      avgDurationMs: Math.round(avgDuration),
      retryStats: {
        totalRetries: 0, // Would track from audit events
        avgRetriesPerGeneration: 0,
      },
      errorDistribution: [],
      byFormat: [],
      dailyTrend: Array.from(dailyTrend.entries()).map(([date, data]) => ({
        date,
        count: data.count,
        successful: data.successful,
      })),
    };
  }

  async getBrandMemoryAnalytics(clientId: string): Promise<BrandMemoryAnalytics> {
    const memories = await prisma.brandMemory.findMany({ where: { clientId } });
    const approvedCount = memories.filter(m => m.successCount > 0).length;
    const rejectedCount = memories.filter(m => m.failureCount > m.successCount).length;

    const confidenceDistribution = {
      veryHigh: memories.filter(m => m.confidenceScore.toNumber() >= 0.8).length,
      high: memories.filter(m => m.confidenceScore.toNumber() >= 0.6 && m.confidenceScore.toNumber() < 0.8).length,
      medium: memories.filter(m => m.confidenceScore.toNumber() >= 0.4 && m.confidenceScore.toNumber() < 0.6).length,
      low: memories.filter(m => m.confidenceScore.toNumber() >= 0.2 && m.confidenceScore.toNumber() < 0.4).length,
      veryLow: memories.filter(m => m.confidenceScore.toNumber() < 0.2).length,
    };

    const byType = Array.from(
      memories.reduce((acc, m) => {
        const existing = acc.get(m.memoryType) || { count: 0, confidence: new Decimal(0) };
        existing.count++;
        existing.confidence = existing.confidence.plus(m.confidenceScore);
        acc.set(m.memoryType, existing);
        return acc;
      }, new Map<string, { count: number; confidence: Decimal }>())
    ).map(([type, data]) => ({
      type,
      count: data.count,
      avgConfidence: Math.round(data.confidence.toNumber() / data.count * 100) / 100,
    }));

    const sorted = [...memories].sort((a, b) => b.usageCount - a.usageCount);
    const ageDistribution = {
      '0-7d': memories.filter(m => {
        const days = (Date.now() - m.discoveredAt.getTime()) / (1000 * 60 * 60 * 24);
        return days <= 7;
      }).length,
      '7-30d': memories.filter(m => {
        const days = (Date.now() - m.discoveredAt.getTime()) / (1000 * 60 * 60 * 24);
        return days > 7 && days <= 30;
      }).length,
      '30-90d': memories.filter(m => {
        const days = (Date.now() - m.discoveredAt.getTime()) / (1000 * 60 * 60 * 24);
        return days > 30 && days <= 90;
      }).length,
      '90d+': memories.filter(m => {
        const days = (Date.now() - m.discoveredAt.getTime()) / (1000 * 60 * 60 * 24);
        return days > 90;
      }).length,
    };

    return {
      totalMemories: memories.length,
      activeMemories: memories.filter(m => m.isActive).length,
      approvedMemories: approvedCount,
      rejectedMemories: rejectedCount,
      avgConfidence: memories.length
        ? memories.reduce((sum, m) => sum + m.confidenceScore.toNumber(), 0) / memories.length
        : 0,
      confidenceDistribution,
      byType,
      growthTrend: [], // Would aggregate from GenerationContext history
      mostUsed: sorted.slice(0, 10).map(m => ({
        id: m.id,
        value: m.value,
        usageCount: m.usageCount,
        confidence: m.confidenceScore.toNumber(),
      })),
      leastUsed: sorted.reverse().slice(0, 5).map(m => ({
        id: m.id,
        value: m.value,
        usageCount: m.usageCount,
        confidence: m.confidenceScore.toNumber(),
      })),
      ageDistribution,
      topPerforming: sorted.filter(m => m.successCount > 0).slice(0, 10).map(m => ({
        id: m.id,
        value: m.value,
        successRate: m.usageCount > 0 ? (m.successCount / m.usageCount) * 100 : 0,
        usageCount: m.usageCount,
      })),
    };
  }

  async getQualityAnalytics(clientId: string, startDate: Date, endDate: Date): Promise<QualityAnalytics> {
    const history = await prisma.aIGenerationHistory.findMany({
      where: {
        clientId,
        createdAt: { gte: startDate, lte: endDate },
      },
    });

    const avgQuality = history.length
      ? history.reduce((sum, h) => sum + (h.qualityScore?.toNumber() || 0), 0) / history.length
      : 0;

    const qualityDistribution = {
      '0-20': history.filter(h => h.qualityScore && h.qualityScore.toNumber() < 20).length,
      '20-40': history.filter(h => h.qualityScore && h.qualityScore.toNumber() >= 20 && h.qualityScore.toNumber() < 40).length,
      '40-60': history.filter(h => h.qualityScore && h.qualityScore.toNumber() >= 40 && h.qualityScore.toNumber() < 60).length,
      '60-80': history.filter(h => h.qualityScore && h.qualityScore.toNumber() >= 60 && h.qualityScore.toNumber() < 80).length,
      '80-100': history.filter(h => h.qualityScore && h.qualityScore.toNumber() >= 80).length,
    };

    const byMethod = Array.from(
      history.reduce((acc, h) => {
        const method = h.generationMethod || 'unknown';
        const existing = acc.get(method) || { total: 0, count: 0 };
        existing.total += h.qualityScore?.toNumber() || 0;
        existing.count++;
        acc.set(method, existing);
        return acc;
      }, new Map<string, { total: number; count: number }>())
    ).map(([method, data]) => ({
      method,
      avgQuality: data.count > 0 ? Math.round(data.total / data.count * 100) / 100 : 0,
      count: data.count,
    }));

    const sorted = [...history].sort((a, b) => (a.qualityScore?.toNumber() || 0) - (b.qualityScore?.toNumber() || 0));

    return {
      avgQualityScore: Math.round(avgQuality * 100) / 100,
      avgBrandScore: Math.round(avgQuality * 0.95 * 100) / 100,
      avgReadabilityScore: Math.round(avgQuality * 0.92 * 100) / 100,
      qualityTrend: [], // Would aggregate daily
      brandConsistencyTrend: [],
      readabilityTrend: [],
      qualityDistribution,
      byMethod,
      lowestQuality: sorted.slice(0, 5).map(h => ({
        id: h.id,
        score: h.qualityScore?.toNumber() || 0,
        method: h.generationMethod || 'unknown',
        createdAt: h.createdAt.toISOString(),
      })),
      highestQuality: sorted.reverse().slice(0, 5).map(h => ({
        id: h.id,
        score: h.qualityScore?.toNumber() || 0,
        method: h.generationMethod || 'unknown',
        createdAt: h.createdAt.toISOString(),
      })),
      qualityImprovement: 0,
    };
  }

  async getRecommendations(clientId: string): Promise<Recommendation[]> {
    const recommendations: Recommendation[] = [];

    const [memories, history, prompts] = await Promise.all([
      prisma.brandMemory.findMany({ where: { clientId } }),
      prisma.aIGenerationHistory.findMany({ where: { clientId } }),
      prisma.promptHistory.findMany({ where: { clientId } }),
    ]);

    // Low confidence memories
    const lowConfidence = memories.filter(m => m.confidenceScore < new Decimal(0.3));
    if (lowConfidence.length > 0) {
      recommendations.push({
        id: 'low-confidence-' + Date.now(),
        type: 'data-quality',
        priority: 'medium',
        title: `${lowConfidence.length} Memories with Low Confidence`,
        description: `You have ${lowConfidence.length} memories with confidence scores below 30%. These should be reviewed or removed.`,
        action: 'Review low-confidence memories',
        impact: 'Improve AI decision quality',
      });
    }

    // Stale memories
    const staleMemories = memories.filter(m => {
      const lastUsed = m.lastUsedAt;
      if (!lastUsed) return true;
      const days = (Date.now() - lastUsed.getTime()) / (1000 * 60 * 60 * 24);
      return days > 90;
    });
    if (staleMemories.length > 0) {
      recommendations.push({
        id: 'stale-memories-' + Date.now(),
        type: 'learning',
        priority: 'low',
        title: `${staleMemories.length} Stale Memories (90+ days unused)`,
        description: `Consider archiving or reviewing these unused memories.`,
        action: 'Archive or refresh stale memories',
        impact: 'Improve memory freshness',
      });
    }

    // High failure rate prompts
    const failingPrompts = prompts.filter(p => {
      const failRate = p.successCount === 0 ? 100 : 100 - (p.successCount / (p.successCount + p.userRejects) * 100);
      return failRate > 50;
    });
    if (failingPrompts.length > 0) {
      recommendations.push({
        id: 'failing-prompts-' + Date.now(),
        type: 'quality',
        priority: 'high',
        title: `${failingPrompts.length} Prompts with >50% Rejection Rate`,
        description: `These prompts have high rejection rates and should be optimized or removed.`,
        action: 'Optimize or remove underperforming prompts',
        impact: 'Reduce generation failures',
      });
    }

    // Recent quality decline
    const recentHistory = history.slice(-50);
    const olderHistory = history.slice(-100, -50);
    if (recentHistory.length > 0 && olderHistory.length > 0) {
      const recentAvg = recentHistory.reduce((sum, h) => sum + (h.qualityScore?.toNumber() || 0), 0) / recentHistory.length;
      const olderAvg = olderHistory.reduce((sum, h) => sum + (h.qualityScore?.toNumber() || 0), 0) / olderHistory.length;
      if (recentAvg < olderAvg * 0.9) {
        recommendations.push({
          id: 'quality-decline-' + Date.now(),
          type: 'performance',
          priority: 'high',
          title: 'Recent Quality Decline Detected',
          description: `Your average quality score has declined by ${Math.round((1 - recentAvg / olderAvg) * 100)}% in recent generations.`,
          action: 'Review recent generations and memory updates',
          impact: 'Maintain generation quality',
        });
      }
    }

    return recommendations;
  }

  async getPipelineHealth(clientId: string): Promise<PipelineHealth> {
    // Mock implementation - would check actual service health
    return {
      status: 'healthy',
      components: {
        brandMemory: { status: 'ok', lastCheck: new Date().toISOString() },
        contextBuilder: { status: 'ok', lastCheck: new Date().toISOString() },
        promptOptimizer: { status: 'ok', lastCheck: new Date().toISOString() },
        unifiedOpenAI: { status: 'ok', lastCheck: new Date().toISOString() },
        learningEngine: { status: 'ok', lastCheck: new Date().toISOString() },
        qualityTracker: { status: 'ok', lastCheck: new Date().toISOString() },
        cache: { status: 'ok', lastCheck: new Date().toISOString() },
        queue: { status: 'ok', lastCheck: new Date().toISOString() },
      },
    };
  }
}

export const aiAnalyticsService = new AIAnalyticsService();
