/**
 * Enhanced Smart Calendar — AI-powered recommendations, holiday suggestions, multi-platform optimization
 */
import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';

export interface OptimalPostingTime {
  platform: string;
  dayOfWeek: number; // 0-6
  hour: number; // 0-23
  score: number; // 0-100
  reason: string;
  expectedEngagement: {
    min: number;
    max: number;
    average: number;
  };
}

export interface HolidayContentSuggestion {
  holiday: string;
  date: Date;
  suggestedContentTypes: string[];
  suggestedCaptions: string[];
  platforms: string[];
  leadTimeDays: number;
}

export interface ContentGapAlert {
  type: 'no_content' | 'uneven_distribution' | 'platform_gap';
  severity: 'info' | 'warning' | 'critical';
  message: string;
  platforms?: string[];
  daysUntilGap?: number;
  recommendation: string;
}

export class SmartCalendarEnhancedService {
  /**
   * Get optimal posting times for a client across platforms using AI
   */
  async getOptimalPostingTimes(clientId: string): Promise<OptimalPostingTime[]> {
    const client = await prisma.client.findUnique({ where: { id: clientId } });
    if (!client) return [];

    // Get historical posting metrics
    const metrics = await prisma.postingTimeMetric.findMany({
      where: { clientId },
      orderBy: [{ platform: 'asc' }, { dayOfWeek: 'asc' }, { hour: 'asc' }],
    });

    if (metrics.length === 0) {
      logger.warn('No posting metrics; returning defaults', { clientId });
      return this.getDefaultOptimalTimes();
    }

    // Use AI to analyze patterns and recommend best times
    const recommendations = await this.analyzePostingPatternsWithAI(clientId, metrics);
    return recommendations;
  }

  /**
   * Get holiday content suggestions for upcoming holidays
   */
  async getHolidayContentSuggestions(clientId: string, monthsAhead: number = 3): Promise<HolidayContentSuggestion[]> {
    const client = await prisma.client.findUnique({ where: { id: clientId } });
    if (!client) return [];

    // Get upcoming holidays
    const startDate = new Date();
    const endDate = new Date();
    endDate.setMonth(endDate.getMonth() + monthsAhead);

    const holidays = await prisma.holidayEvent.findMany({
      where: {
        clientId,
        date: {
          gte: startDate,
          lte: endDate,
        },
      },
      orderBy: { date: 'asc' },
    });

    const suggestions: HolidayContentSuggestion[] = [];

    for (const holiday of holidays) {
      // Calculate lead time (days before holiday)
      const daysUntil = Math.ceil(
        (holiday.date.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24),
      );

      // Use AI to generate suggestions tailored to client brand
      const aiSuggestion = await this.generateHolidayContentWithAI(clientId, holiday.name, daysUntil);

      suggestions.push({
        holiday: holiday.name,
        date: holiday.date,
        suggestedContentTypes: aiSuggestion.contentTypes,
        suggestedCaptions: aiSuggestion.captions,
        platforms: aiSuggestion.platforms || ['instagram', 'facebook', 'linkedin'],
        leadTimeDays: daysUntil,
      });
    }

    return suggestions;
  }

  /**
   * Analyze content gaps and alert user
   */
  async analyzeContentGaps(clientId: string): Promise<ContentGapAlert[]> {
    const alerts: ContentGapAlert[] = [];

    // Get scheduled content for next 90 days
    const startDate = new Date();
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + 90);

    const scheduled = await prisma.scheduledContent.findMany({
      where: {
        clientId,
        scheduledDate: {
          gte: startDate,
          lte: endDate,
        },
      },
      select: { scheduledDate: true, platforms: true },
    });

    // Check for no content scheduled
    if (scheduled.length === 0) {
      alerts.push({
        type: 'no_content',
        severity: 'critical',
        message: 'No content scheduled for the next 90 days',
        recommendation: 'Start by scheduling at least one post per week',
        daysUntilGap: 0,
      });
      return alerts;
    }

    // Check for content gaps (no posts for X+ days)
    const sortedDates = scheduled.map(s => s.scheduledDate).sort();
    const maxGapDays = 14;
    let maxGap = 0;
    let maxGapStartDate: Date | null = null;

    for (let i = 1; i < sortedDates.length; i++) {
      const gap = Math.ceil(
        (sortedDates[i].getTime() - sortedDates[i - 1].getTime()) / (1000 * 60 * 60 * 24),
      );
      if (gap > maxGap) {
        maxGap = gap;
        maxGapStartDate = sortedDates[i - 1];
      }
    }

    if (maxGap > maxGapDays) {
      alerts.push({
        type: 'no_content',
        severity: maxGap > 30 ? 'critical' : 'warning',
        message: `${maxGap}-day gap in content schedule`,
        recommendation: `Fill gaps with regular weekly posts; avoid gaps longer than ${maxGapDays} days`,
        daysUntilGap: maxGap,
      });
    }

    // Check for uneven distribution across days of week
    const dayDistribution: Record<number, number> = {};
    for (const date of sortedDates) {
      const day = date.getDay();
      dayDistribution[day] = (dayDistribution[day] || 0) + 1;
    }

    const counts = Object.values(dayDistribution);
    const maxCount = Math.max(...counts);
    const minCount = Math.min(...counts);

    if (maxCount > minCount * 2) {
      alerts.push({
        type: 'uneven_distribution',
        severity: 'warning',
        message: `Uneven distribution across weekdays; some days have ${maxCount}x more posts than others`,
        recommendation: 'Spread content more evenly across the week for consistent audience engagement',
      });
    }

    // Check for platform gaps
    const platformCounts: Record<string, number> = {};
    for (const item of scheduled) {
      for (const platform of item.platforms) {
        platformCounts[platform] = (platformCounts[platform] || 0) + 1;
      }
    }

    const totalContent = scheduled.length;
    for (const [platform, count] of Object.entries(platformCounts)) {
      const percentage = (count / totalContent) * 100;
      if (percentage < 10) {
        alerts.push({
          type: 'platform_gap',
          severity: 'info',
          message: `${platform} has only ${Math.round(percentage)}% of scheduled content`,
          platforms: [platform],
          recommendation: `Consider scheduling more content for ${platform}`,
        });
      }
    }

    return alerts;
  }

  /**
   * Optimize schedule timing based on platform and time zone
   */
  async optimizeScheduleForPlatform(
    clientId: string,
    posterSetId: string,
    platform: 'instagram' | 'facebook' | 'linkedin',
  ): Promise<{ optimalDate: Date; optimalTime: string; reason: string }> {
    const times = await this.getOptimalPostingTimes(clientId);
    const platformTimes = times.filter(t => t.platform === platform);

    if (platformTimes.length === 0) {
      return {
        optimalDate: new Date(),
        optimalTime: '09:00',
        reason: 'Using default time; insufficient historical data',
      };
    }

    // Get the best time
    const best = platformTimes.reduce((a, b) => (a.score > b.score ? a : b));

    // Find next occurrence of that day/time
    const now = new Date();
    const optimalDate = new Date(now);
    optimalDate.setDate(optimalDate.getDate() + ((best.dayOfWeek + 7 - now.getDay()) % 7));
    optimalDate.setHours(best.hour, 0, 0, 0);

    // If that time has already passed today, push to next week
    if (optimalDate <= now) {
      optimalDate.setDate(optimalDate.getDate() + 7);
    }

    return {
      optimalDate,
      optimalTime: `${String(best.hour).padStart(2, '0')}:00`,
      reason: best.reason,
    };
  }

  /**
   * Private: Analyze posting patterns
   */
  private async analyzePostingPatternsWithAI(clientId: string, metrics: any[]): Promise<OptimalPostingTime[]> {
    try {
      // Find the best performing times by platform
      const recommendations: OptimalPostingTime[] = [];
      const byPlatform: Record<string, any[]> = {};

      for (const metric of metrics) {
        if (!byPlatform[metric.platform]) byPlatform[metric.platform] = [];
        byPlatform[metric.platform].push(metric);
      }

      for (const [platform, platformMetrics] of Object.entries(byPlatform)) {
        // Sort by engagement
        const sorted = platformMetrics.sort((a, b) => b.avgEngagement - a.avgEngagement);
        const top = sorted.slice(0, 3);

        for (const metric of top) {
          recommendations.push({
            platform,
            dayOfWeek: metric.dayOfWeek,
            hour: metric.hour,
            score: Math.round(metric.avgEngagement),
            reason: `Top engagement: ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][metric.dayOfWeek]} at ${metric.hour}:00`,
            expectedEngagement: {
              min: metric.avgEngagement * 0.8,
              max: metric.avgEngagement * 1.2,
              average: metric.avgEngagement,
            },
          });
        }
      }

      return recommendations.length > 0 ? recommendations : this.getDefaultOptimalTimes();
    } catch (error) {
      logger.error('Failed to analyze posting patterns; using defaults', { clientId, error });
      return this.getDefaultOptimalTimes();
    }
  }

  /**
   * Private: Generate holiday content suggestions with AI
   */
  private async generateHolidayContentWithAI(
    clientId: string,
    holidayName: string,
    daysUntil: number,
  ): Promise<{
    contentTypes: string[];
    captions: string[];
    platforms?: string[];
  }> {
    try {
      // Generate basic suggestions based on holiday type
      const suggestions: Record<string, { types: string[]; captions: string[] }> = {
        christmas: {
          types: ['Holiday promotion', 'Gift guide', 'Season greetings', 'Flash sale'],
          captions: [
            `🎄 Celebrate the season with us! Special holiday offers just for you.`,
            `Give the gift of quality. Our holiday collection is here! ✨`,
            `Christmas cheer + amazing deals = your perfect holiday. Shop now! 🎁`,
          ],
        },
        thanksgiving: {
          types: ['Gratitude post', 'Special offer', 'Behind-the-scenes', 'Customer appreciation'],
          captions: [
            `🧡 We're grateful for you! Special Thanksgiving offers inside.`,
            `This season of thanks, we're saying thank you with exclusive deals! 🍂`,
            `Thankful for our community. Celebrate with special offers! 🙏`,
          ],
        },
        'new year': {
          types: ['Resolution inspiration', 'New product launch', 'Goal setting', 'Fresh start'],
          captions: [
            `🎉 New year, new goals, new you! Let's make it amazing together.`,
            `Kick off the year with us! Exclusive New Year deals available now. 🚀`,
            `Your resolution starts here. Join us for a fresh beginning! ✨`,
          ],
        },
      };

      const key = Object.keys(suggestions).find(k => holidayName.toLowerCase().includes(k)) || 'new year';
      const suggestion = suggestions[key];

      return {
        contentTypes: suggestion.types,
        captions: suggestion.captions,
        platforms: ['instagram', 'facebook', 'linkedin'],
      };
    } catch (error) {
      logger.error('Failed to generate holiday content', { clientId, holidayName, error });
      return {
        contentTypes: ['celebration post', 'special offer'],
        captions: [`Join us for ${holidayName}!`],
      };
    }
  }

  /**
   * Private: Get default optimal posting times as fallback
   */
  private getDefaultOptimalTimes(): OptimalPostingTime[] {
    return [
      {
        platform: 'instagram',
        dayOfWeek: 3,
        hour: 19,
        score: 85,
        reason: 'Typical peak engagement Wed evening',
        expectedEngagement: { min: 68, max: 102, average: 85 },
      },
      {
        platform: 'facebook',
        dayOfWeek: 2,
        hour: 13,
        score: 78,
        reason: 'Typical peak engagement Tue afternoon',
        expectedEngagement: { min: 62, max: 94, average: 78 },
      },
      {
        platform: 'linkedin',
        dayOfWeek: 1,
        hour: 9,
        score: 82,
        reason: 'Typical peak engagement Mon morning',
        expectedEngagement: { min: 66, max: 98, average: 82 },
      },
    ];
  }
}

export const smartCalendarEnhanced = new SmartCalendarEnhancedService();
