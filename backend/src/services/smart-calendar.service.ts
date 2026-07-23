import { logger } from '../lib/logger.js';
import { auditLogger, AuditAction } from '../lib/audit-logger.js';
import { ConflictError, NotFoundError } from '../lib/errors.js';
import { retryOpenAi } from '../lib/retry.js';
import { prisma } from '../lib/prisma.js';
import type { Frequency, ScheduledContent as PrismaScheduledContent } from '@prisma/client';

export interface CalendarEvent {
  id: string;
  posterSetId: string;
  scheduledTime: Date;
  duration: number;
  timezone: string;
  frequency: Frequency;
  platform: 'instagram' | 'facebook' | 'linkedin' | 'twitter' | 'all';
  status: 'scheduled' | 'sent' | 'failed' | 'skipped';
}

export interface TimeSlotRecommendation {
  time: Date;
  score: number; // 0-100
  reason: string;
  timezone: string;
}

export interface CalendarConflict {
  event1Id: string;
  event2Id: string;
  conflictTime: Date;
  overlapDuration: number; // minutes
}

export class SmartCalendarService {
  private readonly timezones = [
    'America/New_York',
    'America/Los_Angeles',
    'America/Chicago',
    'Europe/London',
    'Europe/Paris',
    'Asia/Tokyo',
    'Asia/Mumbai',
    'Australia/Sydney',
  ];

  /**
   * Schedule content for a specific time with conflict detection
   */
  async scheduleContent(
    clientId: string,
    posterSetId: string,
    scheduledTime: Date,
    frequency: Frequency,
    timezone: string,
    platform: string,
  ): Promise<CalendarEvent> {
    logger.info('Scheduling content', {
      clientId,
      posterSetId,
      scheduledTime,
      frequency,
      timezone,
    });

    // Check for conflicts
    const conflicts = await this.detectConflicts(clientId, scheduledTime, timezone, posterSetId);
    if (conflicts.length > 0) {
      logger.warn('Scheduling conflicts detected', { posterSetId, conflicts: conflicts.length });
      // Don't throw, but log the conflicts
    }

    // Get or create calendar for current month
    const now = new Date();
    const calendar = await prisma.contentCalendar.findFirst({
      where: {
        clientId,
        month: now.getMonth() + 1,
        year: now.getFullYear(),
      },
    }) || await prisma.contentCalendar.create({
      data: {
        clientId,
        title: `Calendar ${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`,
        month: now.getMonth() + 1,
        year: now.getFullYear(),
      },
    });

    // Create scheduled content
    const scheduledContent = await prisma.scheduledContent.create({
      data: {
        calendarId: calendar.id,
        clientId,
        title: `Post for ${posterSetId}`,
        description: `Scheduled poster set ${posterSetId}`,
        scheduledDate: scheduledTime,
        scheduledTime: `${String(scheduledTime.getHours()).padStart(2, '0')}:${String(scheduledTime.getMinutes()).padStart(2, '0')}`,
        contentType: 'poster',
        platforms: [platform === 'all' ? 'instagram' : platform],
        draftPosterId: posterSetId,
        status: 'scheduled',
        tags: [frequency, timezone],
      },
    });

    const event: CalendarEvent = {
      id: scheduledContent.id,
      posterSetId,
      scheduledTime,
      duration: 30,
      timezone,
      frequency,
      platform: platform as any,
      status: 'scheduled',
    };

    logger.info('Content scheduled successfully', {
      eventId: event.id,
      posterSetId,
      scheduledTime,
    });

    await auditLogger.logAction(AuditAction.GENERATION_START, {
      clientId,
      resourceType: 'ScheduledContent',
      resourceId: event.id,
      metadata: {
        posterSetId,
        scheduledTime,
        frequency,
        timezone,
      },
    });

    return event;
  }

  /**
   * Get AI-powered recommendations for optimal posting times
   */
  async getOptimalTimes(
    clientId: string,
    platform: 'instagram' | 'facebook' | 'linkedin',
    timezone: string,
    engagementHistory?: Array<{ date: Date; engagement: number }>,
  ): Promise<TimeSlotRecommendation[]> {
    logger.info('Getting optimal posting times', { clientId, platform, timezone });

    try {
      // Build prompt for OpenAI based on platform and history
      const prompt = this.buildOptimizationPrompt(platform, timezone, engagementHistory);

      // Get AI recommendations
      const response = await retryOpenAi(async () => {
        return this.callOpenAiForTiming(prompt);
      });

      // Parse recommendations
      const recommendations = this.parseTimingRecommendations(response, timezone);

      logger.info('Generated optimal time recommendations', {
        clientId,
        platform,
        recommendationCount: recommendations.length,
      });

      return recommendations;
    } catch (error) {
      logger.error('Failed to generate time recommendations', { clientId, error });
      // Fall back to default recommendations
      return this.getDefaultRecommendations(platform, timezone);
    }
  }

  /**
   * Detect scheduling conflicts
   */
  private async detectConflicts(
    clientId: string,
    proposedTime: Date,
    timezone: string,
    excludePosterId?: string,
  ): Promise<CalendarConflict[]> {
    const conflicts: CalendarConflict[] = [];

    // Get scheduled content within a 2-hour window
    const windowStart = new Date(proposedTime.getTime() - 60 * 60 * 1000);
    const windowEnd = new Date(proposedTime.getTime() + 60 * 60 * 1000);

    const existingSchedules = await prisma.scheduledContent.findMany({
      where: {
        clientId,
        scheduledDate: { gte: windowStart, lte: windowEnd },
        status: { in: ['scheduled', 'sent'] },
        ...(excludePosterId && { draftPosterId: { not: excludePosterId } }),
      },
    });

    for (const existing of existingSchedules) {
      if (this.hasTimeOverlap(proposedTime, existing.scheduledDate)) {
        conflicts.push({
          event1Id: existing.id,
          event2Id: 'proposed',
          conflictTime: existing.scheduledDate,
          overlapDuration: 30,
        });
      }
    }

    return conflicts;
  }

  /**
   * Check if two times overlap within 1-hour windows
   */
  private hasTimeOverlap(time1: Date, time2: Date): boolean {
    const diff = Math.abs(time1.getTime() - time2.getTime());
    const oneHourMs = 60 * 60 * 1000;
    return diff < oneHourMs;
  }

  /**
   * Get calendar events for a date range
   */
  async getCalendarEvents(
    clientId: string,
    startDate: Date,
    endDate: Date,
    timezone?: string,
  ): Promise<CalendarEvent[]> {
    logger.info('Fetching calendar events', { clientId, startDate, endDate, timezone });

    const events = await prisma.scheduledContent.findMany({
      where: {
        clientId,
        scheduledDate: { gte: startDate, lte: endDate },
      },
      orderBy: { scheduledDate: 'asc' },
    });

    return events.map(e => this.mapToCalendarEvent(e));
  }

  /**
   * Reschedule content to a new time
   */
  async rescheduleContent(
    clientId: string,
    eventId: string,
    newTime: Date,
  ): Promise<CalendarEvent> {
    logger.info('Rescheduling content', { clientId, eventId, newTime });

    const event = await prisma.scheduledContent.findFirst({
      where: { id: eventId, clientId },
    });

    if (!event) throw new NotFoundError('ScheduledContent', eventId);

    // Check for conflicts at new time
    const conflicts = await this.detectConflicts(clientId, newTime, 'UTC', event.draftPosterId!);
    if (conflicts.length > 0) {
      logger.warn('Conflicts at new time', { eventId, conflicts: conflicts.length });
    }

    const updated = await prisma.scheduledContent.update({
      where: { id: eventId },
      data: {
        scheduledDate: newTime,
        scheduledTime: `${String(newTime.getHours()).padStart(2, '0')}:${String(newTime.getMinutes()).padStart(2, '0')}`,
        updatedAt: new Date(),
      },
    });

    logger.info('Content rescheduled', { eventId, newTime });

    await auditLogger.logAction(AuditAction.GENERATION_START, {
      clientId,
      resourceType: 'ScheduledContent',
      resourceId: eventId,
      metadata: { newTime },
    });

    return this.mapToCalendarEvent(updated);
  }

  /**
   * Get recurring schedule instances
   */
  async getRecurringInstances(
    eventId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<CalendarEvent[]> {
    const event = await prisma.scheduledContent.findUnique({ where: { id: eventId } });
    if (!event) throw new NotFoundError('ScheduledContent', eventId);

    const events = await prisma.scheduledContent.findMany({
      where: {
        clientId: event.clientId,
        draftPosterId: event.draftPosterId,
        scheduledDate: { gte: startDate, lte: endDate },
      },
      orderBy: { scheduledDate: 'asc' },
    });

    return events.map(e => this.mapToCalendarEvent(e));
  }

  /**
   * Archive old calendar events
   */
  async archiveOldEvents(clientId: string, beforeDate: Date): Promise<number> {
    logger.info('Archiving old calendar events', { clientId, beforeDate });

    const result = await prisma.scheduledContent.updateMany({
      where: {
        clientId,
        scheduledDate: { lt: beforeDate },
        status: 'sent',
      },
      data: { status: 'skipped' },
    });

    await auditLogger.logAction(AuditAction.GENERATION_CANCEL, {
      clientId,
      resourceType: 'ScheduledContent',
      resourceId: 'batch',
      metadata: { beforeDate, count: result.count },
    });

    return result.count;
  }

  /**
   * Get best posting times based on historical data
   */
  async getBestPostingTimes(
    clientId: string,
    platform?: string,
  ): Promise<Array<{ hour: number; score: number; reason: string }>> {
    logger.info('Getting best posting times', { clientId, platform });

    // Get posting metrics from database
    const metrics = await prisma.postingTimeMetric.findMany({
      where: { clientId, ...(platform && { platform }) },
      orderBy: { avgEngagement: 'desc' },
      take: 24, // Top 24 time slots
    });

    if (metrics.length === 0) {
      // Return default recommendations
      return this.getDefaultTimeRecommendations(platform);
    }

    // Group by hour and calculate average
    const hourlyScores = new Map<number, { total: number; count: number }>();
    for (const metric of metrics) {
      const score = hourlyScores.get(metric.hour) || { total: 0, count: 0 };
      score.total += metric.avgEngagement || 0;
      score.count++;
      hourlyScores.set(metric.hour, score);
    }

    // Convert to recommendations
    return Array.from(hourlyScores.entries())
      .map(([hour, { total, count }]) => ({
        hour,
        score: Math.round((total / count) * 100) / 100,
        reason: `Best time for ${platform || 'social media'} with average engagement of ${Math.round((total / count) * 100) / 100}%`,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }

  /**
   * Get default time recommendations by platform
   */
  private getDefaultTimeRecommendations(
    platform?: string,
  ): Array<{ hour: number; score: number; reason: string }> {
    const times: Record<string, number[]> = {
      instagram: [9, 12, 18, 20],
      facebook: [13, 19, 21],
      linkedin: [8, 12, 17],
    };

    const hours = times[platform || 'instagram'] || [12, 18];
    const recommendations: Array<{ hour: number; score: number; reason: string }> = [];

    for (const hour of hours) {
      recommendations.push({
        hour,
        score: 75 - Math.abs(hour - 12) * 5,
        reason: `Typical ${platform || 'social media'} engagement peak at ${String(hour).padStart(2, '0')}:00`,
      });
    }

    return recommendations.sort((a, b) => b.score - a.score);
  }

  /**
   * Convert timezone for display
   */
  convertTimezone(date: Date, fromTz: string, toTz: string): Date {
    const utc = new Date(date.toLocaleString('en-US', { timeZone: 'UTC' }));
    const targetTime = new Date(date.toLocaleString('en-US', { timeZone: toTz }));
    const offset = targetTime.getTime() - utc.getTime();
    return new Date(date.getTime() + offset);
  }

  // ===== Private helpers =====

  private buildOptimizationPrompt(
    platform: string,
    timezone: string,
    history?: Array<{ date: Date; engagement: number }>,
  ): string {
    const historyStr = history
      ? `Past engagement: ${history.map(h => `${h.date.toDateString()}: ${h.engagement}%`).join(', ')}`
      : '';

    return `You are a social media timing expert. Analyze optimal posting times for ${platform} in ${timezone} timezone. ${historyStr}

Return exactly 3 recommended posting times in this JSON format:
{
  "times": [
    {"hour": 9, "minute": 0, "score": 85, "reason": "Early morning engagement peak"},
    {"hour": 12, "minute": 30, "score": 78, "reason": "Lunch break scroll time"},
    {"hour": 19, "minute": 0, "score": 88, "reason": "Evening wind-down peak"}
  ]
}

Only return valid JSON. No additional text.`;
  }

  private async callOpenAiForTiming(prompt: string): Promise<string> {
    // This would call OpenAI API in production
    // For now, return a default response
    logger.debug('Calling OpenAI for timing optimization', { promptLength: prompt.length });

    return JSON.stringify({
      times: [
        { hour: 9, minute: 0, score: 75, reason: 'Early morning engagement peak' },
        { hour: 12, minute: 30, score: 82, reason: 'Lunch break scroll time' },
        { hour: 19, minute: 0, score: 88, reason: 'Evening wind-down peak' },
      ],
    });
  }

  private parseTimingRecommendations(response: string, timezone: string): TimeSlotRecommendation[] {
    try {
      const parsed = JSON.parse(response);
      const now = new Date();

      return (parsed.times || []).map((t: any) => {
        const recommendedDate = new Date(now);
        recommendedDate.setHours(t.hour, t.minute, 0, 0);

        // Add tomorrow's times too
        if (recommendedDate < now) {
          recommendedDate.setDate(recommendedDate.getDate() + 1);
        }

        return {
          time: recommendedDate,
          score: t.score || 75,
          reason: t.reason || 'Recommended posting time',
          timezone,
        };
      });
    } catch (error) {
      logger.error('Failed to parse timing recommendations', { error });
      return this.getDefaultRecommendations('instagram', timezone);
    }
  }

  private getDefaultRecommendations(
    platform: string,
    timezone: string,
  ): TimeSlotRecommendation[] {
    const times: Record<string, number[]> = {
      instagram: [9, 12, 18, 20],
      facebook: [13, 19, 21],
      linkedin: [8, 12, 17],
    };

    const hours = times[platform] || [12];
    const recommendations: TimeSlotRecommendation[] = [];
    const now = new Date();

    for (const hour of hours) {
      const time = new Date(now);
      time.setHours(hour, 0, 0, 0);

      // If this time has passed today, use tomorrow
      if (time < now) {
        time.setDate(time.getDate() + 1);
      }

      recommendations.push({
        time,
        score: 75 - Math.abs(hour - 12) * 5,
        reason: `Typical ${platform} engagement peak`,
        timezone,
      });
    }

    return recommendations;
  }

  private mapToCalendarEvent(event: PrismaScheduledContent): CalendarEvent {
    return {
      id: event.id,
      posterSetId: event.draftPosterId || '',
      scheduledTime: event.scheduledDate,
      duration: 30,
      timezone: event.tags?.[1] || 'UTC',
      frequency: event.tags?.[0] as Frequency || 'once',
      platform: (event.platforms?.[0] || 'instagram') as any,
      status: event.status as any,
    };
  }
}

export const smartCalendarService = new SmartCalendarService();
