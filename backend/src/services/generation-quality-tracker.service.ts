/**
 * Generation Quality Tracker — Persist quality scores, enable trending, and learning
 * Tracks quality metrics for every generation to improve future outputs
 * Phase 3: Automatically triggers learning engine on high-quality generations
 */
import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';
import { learningEngine } from './learning-engine.service.js';
import { memoryApprovalWorkflow } from './memory-approval-workflow.service.js';

export interface QualityMetrics {
  overallScore: number; // 0-100
  visualQuality: number;
  brandAlignment: number;
  readability: number;
  composition: number;
  colorHarmony: number;
  checksPerformed: string[];
  issues: string[];
  suggestions: string[];
  timestamp: Date;
}

export interface GenerationQualityTrend {
  clientId: string;
  metric: string;
  period: 'daily' | 'weekly' | 'monthly';
  average: number;
  min: number;
  max: number;
  trend: 'improving' | 'stable' | 'declining';
  sampleSize: number;
}

export class GenerationQualityTracker {
  /**
   * Record quality metrics for a generated poster
   * Phase 3: Automatically triggers learning engine on high-quality generations
   */
  async recordQualityMetrics(
    clientId: string,
    posterSetId: string,
    metrics: QualityMetrics,
    metadata?: {
      model?: string;
      prompt?: string;
      userFeedback?: 'liked' | 'regenerated' | 'edited' | 'rejected';
      contextId?: string; // For linking to GenerationContext
    },
  ): Promise<void> {
    try {
      // Update or create AI generation history with quality data
      await prisma.aIGenerationHistory.updateMany({
        where: { posterSetId },
        data: {
          qualityScore: metrics.overallScore,
          qualityChecksPassed: metrics.issues.length === 0,
          qualityCheckDetails: {
            visualQuality: metrics.visualQuality,
            brandAlignment: metrics.brandAlignment,
            readability: metrics.readability,
            composition: metrics.composition,
            colorHarmony: metrics.colorHarmony,
            issues: metrics.issues,
            suggestions: metrics.suggestions,
            checksPerformed: metrics.checksPerformed,
          } as any,
        },
      });

      // Link the score back to the originating context. Analytics and the
      // learning engine read GenerationContext.qualityScore, so recording it
      // only on AIGenerationHistory would leave those blind — including for
      // low-quality runs, which never reach the learning branch below.
      if (metadata?.contextId) {
        await prisma.generationContext.update({
          where: { id: metadata.contextId },
          data: {
            qualityScore: metrics.overallScore,
            ...(metadata.userFeedback && { userFeedback: metadata.userFeedback }),
          },
        });
      }

      logger.info('Quality metrics recorded', {
        clientId,
        posterSetId,
        score: metrics.overallScore,
        feedback: metadata?.userFeedback,
      });

      // Phase 3: Trigger learning on high-quality generations
      if (metrics.overallScore >= 75 && metadata?.contextId) {
        await this.triggerLearningFromQuality(
          clientId,
          metadata.contextId,
          metrics.overallScore,
        );
      }
    } catch (error) {
      logger.error('Failed to record quality metrics', { clientId, posterSetId, error });
    }
  }

  /**
   * Phase 3: Automatically learn from high-quality generations
   */
  private async triggerLearningFromQuality(
    clientId: string,
    contextId: string,
    qualityScore: number,
  ): Promise<void> {
    try {
      logger.info('Triggering learning from quality metrics', {
        clientId,
        contextId,
        qualityScore,
      });

      // Learn from this high-quality generation
      const learning = await learningEngine.learnFromApprovedGeneration(
        clientId,
        contextId,
        qualityScore,
      );

      logger.info('Learning analysis complete', {
        clientId,
        contextId,
        discoveredMemories: learning.discoveredMemories.length,
        newMemories: learning.newMemories,
      });

      // Automatically submit new memories to approval workflow
      for (const memory of learning.discoveredMemories) {
        try {
          // Get the memory from database to get its ID
          const memoryRecord = await prisma.brandMemory.findFirst({
            where: {
              clientId,
              memoryType: memory.memoryType as any,
              value: memory.value,
            },
            orderBy: { discoveredAt: 'desc' },
          });

          if (memoryRecord) {
            await memoryApprovalWorkflow.submitForApproval(
              clientId,
              memoryRecord.id,
              'learning_engine',
              memory.confidence,
            );

            logger.info('Memory submitted for approval', {
              clientId,
              memoryId: memoryRecord.id,
              type: memory.memoryType,
            });
          }
        } catch (error) {
          logger.error('Failed to submit memory for approval', {
            clientId,
            memoryType: memory.memoryType,
            error,
          });
        }
      }
    } catch (error) {
      logger.error('Failed to trigger learning from quality', {
        clientId,
        contextId,
        error,
      });
      // Don't rethrow - quality recording succeeded, learning failure is non-critical
    }
  }

  /**
   * Get quality trend for a specific metric over time
   */
  async getQualityTrend(
    clientId: string,
    metric: 'overall' | 'visual' | 'brand' | 'readability' | 'composition' | 'color',
    days: number = 30,
  ): Promise<GenerationQualityTrend> {
    const since = new Date();
    since.setDate(since.getDate() - days);

    const records = await prisma.aIGenerationHistory.findMany({
      where: {
        clientId,
        createdAt: { gte: since },
        qualityScore: { not: null },
      },
      select: {
        qualityScore: true,
        qualityCheckDetails: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    if (records.length === 0) {
      return {
        clientId,
        metric,
        period: 'daily',
        average: 0,
        min: 0,
        max: 0,
        trend: 'stable',
        sampleSize: 0,
      };
    }

    // Extract the specific metric from quality check details
    const scores = records.map(r => {
      const score = r.qualityScore?.toNumber() || 0;
      if (metric === 'overall') return score;

      const details = (r.qualityCheckDetails as any) || {};
      switch (metric) {
        case 'visual': return details.visualQuality || score;
        case 'brand': return details.brandAlignment || score;
        case 'readability': return details.readability || score;
        case 'composition': return details.composition || score;
        case 'color': return details.colorHarmony || score;
        default: return score;
      }
    });

    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
    const min = Math.min(...scores);
    const max = Math.max(...scores);

    // Determine trend (simple linear regression)
    let trend: 'improving' | 'stable' | 'declining' = 'stable';
    if (scores.length >= 5) {
      const firstHalf = scores.slice(0, Math.floor(scores.length / 2));
      const secondHalf = scores.slice(Math.floor(scores.length / 2));
      const firstAvg = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
      const secondAvg = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;

      const change = secondAvg - firstAvg;
      if (change > 3) trend = 'improving';
      else if (change < -3) trend = 'declining';
    }

    return {
      clientId,
      metric,
      period: 'daily',
      average: Math.round(avg),
      min,
      max,
      trend,
      sampleSize: records.length,
    };
  }

  /**
   * Get quality report: average scores by generation method
   */
  async getQualityReportByMethod(
    clientId: string,
    days: number = 30,
  ): Promise<Record<string, { average: number; count: number }>> {
    const since = new Date();
    since.setDate(since.getDate() - days);

    const records = await prisma.aIGenerationHistory.findMany({
      where: {
        clientId,
        createdAt: { gte: since },
      },
      select: {
        generationMethod: true,
        qualityScore: true,
      },
    });

    const byMethod: Record<string, { scores: number[]; count: number }> = {};

    for (const record of records) {
      const method = record.generationMethod || 'unknown';
      const score = record.qualityScore?.toNumber() || 0;

      if (!byMethod[method]) {
        byMethod[method] = { scores: [], count: 0 };
      }
      byMethod[method].scores.push(score);
      byMethod[method].count++;
    }

    const result: Record<string, { average: number; count: number }> = {};
    for (const [method, data] of Object.entries(byMethod)) {
      const avg = data.scores.reduce((a, b) => a + b, 0) / data.scores.length;
      result[method] = { average: Math.round(avg), count: data.count };
    }

    return result;
  }

  /**
   * Get quality report: worst performing generations (for improvement focus)
   */
  async getLowestQualityGenerations(
    clientId: string,
    limit: number = 10,
  ): Promise<Array<{
    posterSetId?: string;
    qualityScore: number;
    issues: string[];
    suggestions: string[];
    createdAt: Date;
  }>> {
    const records = await prisma.aIGenerationHistory.findMany({
      where: { clientId },
      select: {
        posterSetId: true,
        qualityScore: true,
        qualityCheckDetails: true,
        createdAt: true,
      },
      orderBy: { qualityScore: 'asc' },
      take: limit,
    });

    return records.map(r => ({
      posterSetId: r.posterSetId || undefined,
      qualityScore: r.qualityScore?.toNumber() || 0,
      issues: ((r.qualityCheckDetails as any)?.issues || []) as string[],
      suggestions: ((r.qualityCheckDetails as any)?.suggestions || []) as string[],
      createdAt: r.createdAt,
    }));
  }

  /**
   * Get AI review distribution (what % was excellent/good/fair/poor)
   */
  async getQualityDistribution(clientId: string, days: number = 30) {
    const since = new Date();
    since.setDate(since.getDate() - days);

    const records = await prisma.aIGenerationHistory.findMany({
      where: {
        clientId,
        createdAt: { gte: since },
        qualityScore: { not: null },
      },
      select: { qualityScore: true },
    });

    if (records.length === 0) {
      return { excellent: 0, good: 0, fair: 0, poor: 0, total: 0 };
    }

    const distribution = {
      excellent: 0, // 85-100
      good: 0, // 70-84
      fair: 0, // 50-69
      poor: 0, // 0-49
      total: records.length,
    };

    for (const record of records) {
      const score = record.qualityScore?.toNumber() || 0;
      if (score >= 85) distribution.excellent++;
      else if (score >= 70) distribution.good++;
      else if (score >= 50) distribution.fair++;
      else distribution.poor++;
    }

    return distribution;
  }

  /**
   * Recommend improvements based on quality analysis
   */
  async getQualityImprovementRecommendations(clientId: string): Promise<string[]> {
    const recommendations: string[] = [];

    // Analyze weak areas
    const visualTrend = await this.getQualityTrend(clientId, 'visual');
    const brandTrend = await this.getQualityTrend(clientId, 'brand');
    const readabilityTrend = await this.getQualityTrend(clientId, 'readability');

    if (visualTrend.average < 70) {
      recommendations.push('Visual quality is below target; consider refining visual preferences in Brand Kit');
    }

    if (brandTrend.average < 70) {
      recommendations.push('Brand alignment is weak; review and strengthen brand profile guidelines');
    }

    if (readabilityTrend.average < 70) {
      recommendations.push('Text readability needs improvement; check font sizes and color contrast');
    }

    // Check if trend is declining
    if (visualTrend.trend === 'declining') {
      recommendations.push('Visual quality is declining; model may be experiencing degradation');
    }

    // Get common issues
    const lowestQuality = await this.getLowestQualityGenerations(clientId, 5);
    const commonIssues = new Map<string, number>();

    for (const generation of lowestQuality) {
      for (const issue of generation.issues) {
        commonIssues.set(issue, (commonIssues.get(issue) || 0) + 1);
      }
    }

    const topIssues = Array.from(commonIssues.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([issue]) => issue);

    if (topIssues.length > 0) {
      recommendations.push(`Most common quality issues: ${topIssues.join(', ')}`);
    }

    return recommendations;
  }

  /**
   * Generate quality improvement report (JSON exportable)
   */
  async generateQualityReport(clientId: string, days: number = 30): Promise<any> {
    const [
      distribution,
      byMethod,
      lowestQuality,
      visualTrend,
      brandTrend,
      recommendations,
    ] = await Promise.all([
      this.getQualityDistribution(clientId, days),
      this.getQualityReportByMethod(clientId, days),
      this.getLowestQualityGenerations(clientId, 5),
      this.getQualityTrend(clientId, 'visual', days),
      this.getQualityTrend(clientId, 'brand', days),
      this.getQualityImprovementRecommendations(clientId),
    ]);

    return {
      clientId,
      period: `Last ${days} days`,
      generatedAt: new Date(),
      summary: {
        totalGenerations: distribution.total,
        excellentCount: distribution.excellent,
        goodCount: distribution.good,
        fairCount: distribution.fair,
        poorCount: distribution.poor,
        overallAverage: Math.round(
          ((distribution.excellent * 90 + distribution.good * 77 + distribution.fair * 60 + distribution.poor * 25) /
            distribution.total) || 0,
        ),
      },
      distribution,
      byMethod,
      trends: {
        visualQuality: visualTrend,
        brandAlignment: brandTrend,
      },
      lowestQuality,
      recommendations,
    };
  }
}

export const generationQualityTracker = new GenerationQualityTracker();
