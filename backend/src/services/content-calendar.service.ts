import { prisma } from '../lib/prisma.js';
import type { ContentCalendar, ScheduledContent, RecurringPost, HolidayEvent } from '@prisma/client';
import { logger } from '../lib/logger.js';

// Content Calendar Management
export async function getOrCreateCalendar(clientId: string, month: number, year: number): Promise<ContentCalendar> {
  return prisma.contentCalendar.upsert({
    where: { clientId_month_year: { clientId, month, year } },
    create: { clientId, month, year, title: `${getMonthName(month)} ${year}` },
    update: {},
  });
}

export async function getCalendar(clientId: string, month: number, year: number): Promise<ContentCalendar | null> {
  return prisma.contentCalendar.findUnique({
    where: { clientId_month_year: { clientId, month, year } },
    include: { events: { orderBy: { scheduledDate: 'asc' } } },
  });
}

// Scheduled Content Management
export async function scheduleContent(clientId: string, data: Partial<ScheduledContent>): Promise<ScheduledContent> {
  const calendar = await getOrCreateCalendar(
    clientId,
    new Date(data.scheduledDate!).getMonth() + 1,
    new Date(data.scheduledDate!).getFullYear()
  );

  // Check for conflicts: another post scheduled for the same date
  const existing = await prisma.scheduledContent.findFirst({
    where: {
      clientId,
      scheduledDate: data.scheduledDate!,
      status: { in: ['draft', 'scheduled', 'sent'] }, // Don't count deleted/failed
    },
  });

  if (existing) {
    const errorMsg = `Content already scheduled for ${data.scheduledDate?.toISOString().split('T')[0]} (${existing.title})`;
    logger.warn('Conflict detected when scheduling content', { clientId, existingId: existing.id, newDate: data.scheduledDate });
    throw new Error(errorMsg);
  }

  const content = await prisma.scheduledContent.create({
    data: {
      clientId,
      calendarId: calendar.id,
      title: data.title || 'Untitled',
      description: data.description,
      scheduledDate: data.scheduledDate!,
      scheduledTime: data.scheduledTime,
      contentType: data.contentType || 'poster',
      platforms: data.platforms || ['instagram'],
      status: 'draft',
      tags: data.tags || [],
    },
  });

  logger.info('Content scheduled', { clientId, contentId: content.id, date: data.scheduledDate });
  return content;
}

export async function getScheduledContent(clientId: string, startDate: Date, endDate: Date): Promise<ScheduledContent[]> {
  return prisma.scheduledContent.findMany({
    where: {
      clientId,
      scheduledDate: { gte: startDate, lte: endDate },
    },
    orderBy: { scheduledDate: 'asc' },
  });
}

export async function updateScheduledContent(contentId: string, data: Partial<ScheduledContent>): Promise<ScheduledContent> {
  // If rescheduling to a new date, check for conflicts
  if (data.scheduledDate) {
    const current = await prisma.scheduledContent.findUnique({ where: { id: contentId } });
    if (current && current.scheduledDate !== data.scheduledDate) {
      // Check if another post exists on the new date
      const conflict = await prisma.scheduledContent.findFirst({
        where: {
          clientId: current.clientId,
          scheduledDate: data.scheduledDate,
          id: { not: contentId }, // Exclude current content
          status: { in: ['draft', 'scheduled', 'sent'] },
        },
      });

      if (conflict) {
        const errorMsg = `Content already scheduled for ${data.scheduledDate.toISOString().split('T')[0]} (${conflict.title})`;
        logger.warn('Conflict detected when rescheduling', { contentId, existingId: conflict.id, newDate: data.scheduledDate });
        throw new Error(errorMsg);
      }
    }
  }

  return prisma.scheduledContent.update({
    where: { id: contentId },
    data: { ...data, updatedAt: new Date() },
  });
}

export async function deleteScheduledContent(contentId: string): Promise<void> {
  await prisma.scheduledContent.delete({ where: { id: contentId } });
}

// Recurring Posts
export async function createRecurringPost(clientId: string, data: Partial<RecurringPost>): Promise<RecurringPost> {
  const post = await prisma.recurringPost.create({
    data: {
      clientId,
      title: data.title || 'Untitled',
      description: data.description,
      frequency: data.frequency || 'weekly',
      dayOfWeek: data.dayOfWeek,
      dayOfMonth: data.dayOfMonth,
      month: data.month,
      startDate: data.startDate || new Date(),
      endDate: data.endDate,
      platforms: data.platforms || ['instagram'],
      tags: data.tags || [],
    },
  });

  logger.info('Recurring post created', { clientId, postId: post.id, frequency: data.frequency });
  return post;
}

export async function getRecurringPosts(clientId: string): Promise<RecurringPost[]> {
  return prisma.recurringPost.findMany({
    where: { clientId, isActive: true },
    orderBy: { frequency: 'asc' },
  });
}

export async function updateRecurringPost(postId: string, data: Partial<RecurringPost>): Promise<RecurringPost> {
  return prisma.recurringPost.update({
    where: { id: postId },
    data: { ...data, updatedAt: new Date() },
  });
}

export async function deleteRecurringPost(postId: string): Promise<void> {
  await prisma.recurringPost.update({
    where: { id: postId },
    data: { isActive: false },
  });
}

// Holiday Events
export async function createHolidayEvent(clientId: string, data: Partial<HolidayEvent>): Promise<HolidayEvent> {
  return prisma.holidayEvent.create({
    data: {
      clientId,
      name: data.name || 'Holiday',
      date: data.date!,
      country: data.country,
      suggestedContentTypes: data.suggestedContentTypes || [],
      suggestedCaptions: data.suggestedCaptions || [],
    },
  });
}

export async function getHolidaysForMonth(clientId: string, month: number, year: number): Promise<HolidayEvent[]> {
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0);

  return prisma.holidayEvent.findMany({
    where: {
      clientId,
      date: { gte: startDate, lte: endDate },
    },
    orderBy: { date: 'asc' },
  });
}

// Posting Time Metrics
export async function trackPostingTime(clientId: string, platform: string, dayOfWeek: number, hour: number, engagement: number): Promise<any> {
  return prisma.postingTimeMetric.upsert({
    where: { clientId_platform_dayOfWeek_hour: { clientId, platform, dayOfWeek, hour } },
    create: { clientId, platform, dayOfWeek, hour, avgEngagement: engagement, postCount: 1 },
    update: {
      postCount: { increment: 1 },
      avgEngagement: { increment: engagement },
    },
  });
}

export async function getBestPostingTimes(clientId: string, platform?: string): Promise<any[]> {
  const metrics = await prisma.postingTimeMetric.findMany({
    where: { clientId, ...(platform && { platform }) },
    orderBy: { avgEngagement: 'desc' },
    take: 10,
  });

  return metrics.map(m => ({
    platform: m.platform,
    day: getDayName(m.dayOfWeek),
    hour: `${m.hour}:00`,
    avgEngagement: Math.round(m.avgEngagement * 100),
    postCount: m.postCount,
  }));
}

// Helpers
function getMonthName(month: number): string {
  const months = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return months[month] || '';
}

function getDayName(day: number): string {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return days[day] || '';
}
