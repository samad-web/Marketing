export interface ContentCalendar {
  id: string;
  clientId: string;
  month: number;
  year: number;
  title: string;
  events: ScheduledContent[];
  createdAt: string;
  updatedAt: string;
}

export interface ScheduledContent {
  id: string;
  clientId: string;
  calendarId: string;
  title: string;
  description?: string;
  scheduledDate: string;
  scheduledTime?: string;
  contentType: 'poster' | 'story' | 'reel' | 'carousel';
  platforms: string[];
  status: 'draft' | 'scheduled' | 'published' | 'failed';
  tags: string[];
  posterId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RecurringPost {
  id: string;
  clientId: string;
  title: string;
  description?: string;
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  dayOfWeek?: number;
  dayOfMonth?: number;
  month?: number;
  startDate: string;
  endDate?: string;
  platforms: string[];
  tags: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HolidayEvent {
  id: string;
  clientId: string;
  name: string;
  date: string;
  country?: string;
  suggestedContentTypes: string[];
  suggestedCaptions: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PostingTimeMetric {
  platform: string;
  day: string;
  hour: string;
  avgEngagement: number;
  postCount: number;
}

export type ContentStatus = 'draft' | 'scheduled' | 'published' | 'failed';
export type ContentType = 'poster' | 'story' | 'reel' | 'carousel';
export type Frequency = 'daily' | 'weekly' | 'monthly' | 'yearly';
