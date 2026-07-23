import type { Request, Response } from 'express';
import * as CalendarService from '../services/content-calendar.service.js';
import { logger } from '../lib/logger.js';

// Calendar
export async function getOrCreateCalendar(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const { month, year } = req.query;

    if (!month || !year) {
      res.status(400).json({ error: 'month and year are required' });
      return;
    }

    const calendar = await CalendarService.getOrCreateCalendar(clientId, parseInt(month as string), parseInt(year as string));
    res.json({ success: true, data: calendar });
  } catch (error: any) {
    logger.error('Error creating/fetching calendar', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function getCalendar(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const { month, year } = req.query;

    if (!month || !year) {
      res.status(400).json({ error: 'month and year are required' });
      return;
    }

    const calendar = await CalendarService.getCalendar(clientId, parseInt(month as string), parseInt(year as string));
    if (!calendar) {
      res.status(404).json({ error: 'Calendar not found' });
      return;
    }
    res.json({ success: true, data: calendar });
  } catch (error: any) {
    logger.error('Error fetching calendar', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

// Scheduled Content
export async function scheduleContent(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const content = await CalendarService.scheduleContent(clientId, req.body);
    res.status(201).json({ success: true, data: content });
  } catch (error: any) {
    logger.error('Error scheduling content', { error: error.message });
    // Conflict errors (duplicate scheduling) should return 409
    if (error.message && error.message.includes('already scheduled')) {
      res.status(409).json({ error: error.message });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
}

export async function getScheduledContent(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      res.status(400).json({ error: 'startDate and endDate are required' });
      return;
    }

    const content = await CalendarService.getScheduledContent(clientId, new Date(startDate as string), new Date(endDate as string));
    res.json({ success: true, data: content });
  } catch (error: any) {
    logger.error('Error fetching scheduled content', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function updateScheduledContent(req: Request, res: Response) {
  try {
    const { contentId } = req.params;
    const content = await CalendarService.updateScheduledContent(contentId, req.body);
    res.json({ success: true, data: content });
  } catch (error: any) {
    logger.error('Error updating scheduled content', { error: error.message });
    // Conflict errors should return 409
    if (error.message && error.message.includes('already scheduled')) {
      res.status(409).json({ error: error.message });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
}

export async function deleteScheduledContent(req: Request, res: Response) {
  try {
    const { contentId } = req.params;
    await CalendarService.deleteScheduledContent(contentId);
    res.json({ success: true, message: 'Content deleted' });
  } catch (error: any) {
    logger.error('Error deleting scheduled content', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

// Recurring Posts
export async function createRecurringPost(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const post = await CalendarService.createRecurringPost(clientId, req.body);
    res.json({ success: true, data: post });
  } catch (error: any) {
    logger.error('Error creating recurring post', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function getRecurringPosts(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const posts = await CalendarService.getRecurringPosts(clientId);
    res.json({ success: true, data: posts });
  } catch (error: any) {
    logger.error('Error fetching recurring posts', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function updateRecurringPost(req: Request, res: Response) {
  try {
    const { postId } = req.params;
    const post = await CalendarService.updateRecurringPost(postId, req.body);
    res.json({ success: true, data: post });
  } catch (error: any) {
    logger.error('Error updating recurring post', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function deleteRecurringPost(req: Request, res: Response) {
  try {
    const { postId } = req.params;
    await CalendarService.deleteRecurringPost(postId);
    res.json({ success: true, message: 'Post deleted' });
  } catch (error: any) {
    logger.error('Error deleting recurring post', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

// Holiday Events
export async function createHolidayEvent(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const event = await CalendarService.createHolidayEvent(clientId, req.body);
    res.json({ success: true, data: event });
  } catch (error: any) {
    logger.error('Error creating holiday event', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function getHolidaysForMonth(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const { month, year } = req.query;

    if (!month || !year) {
      res.status(400).json({ error: 'month and year are required' });
      return;
    }

    const holidays = await CalendarService.getHolidaysForMonth(clientId, parseInt(month as string), parseInt(year as string));
    res.json({ success: true, data: holidays });
  } catch (error: any) {
    logger.error('Error fetching holidays', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

// Posting Time Metrics
export async function trackPostingTime(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const { platform, dayOfWeek, hour, engagement } = req.body;

    if (!platform || dayOfWeek === undefined || hour === undefined || engagement === undefined) {
      res.status(400).json({ error: 'platform, dayOfWeek, hour, and engagement are required' });
      return;
    }

    const metric = await CalendarService.trackPostingTime(clientId, platform, dayOfWeek, hour, engagement);
    res.json({ success: true, data: metric });
  } catch (error: any) {
    logger.error('Error tracking posting time', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}

export async function getBestPostingTimes(req: Request, res: Response) {
  try {
    const { clientId } = req.params;
    const platform = req.query.platform as string | undefined;
    const times = await CalendarService.getBestPostingTimes(clientId, platform);
    res.json({ success: true, data: times });
  } catch (error: any) {
    logger.error('Error fetching best posting times', { error: error.message });
    res.status(500).json({ error: error.message });
  }
}
