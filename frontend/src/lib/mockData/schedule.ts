/* Mock schedule data for Phase 9 Smart Content Calendar */

export interface ScheduledPost {
  id: string;
  posterId: string;
  campaignId: string;
  title: string;
  scheduledDate: string;
  scheduledTime?: string;
  channels: string[];
  status: 'draft' | 'scheduled' | 'published' | 'failed';
  thumbnail?: string;
  recurring?: {
    enabled: boolean;
    pattern: 'daily' | 'weekly' | 'monthly' | 'custom';
    endDate?: string;
    daysOfWeek?: number[];
  };
  aiSuggested?: boolean;
  aiConfidence?: number;
}

export interface HolidayEvent {
  name: string;
  date: string;
  category: 'holiday' | 'event' | 'awareness';
  emoji?: string;
}

export const MOCK_SCHEDULED_POSTS: ScheduledPost[] = [
  // July 2026 - Summer Collection Campaign
  {
    id: 'sp_001',
    posterId: 'poster_001',
    campaignId: 'camp_001',
    title: 'Summer Vibes Launch',
    scheduledDate: '2026-07-01',
    scheduledTime: '09:00',
    channels: ['Instagram', 'Facebook'],
    status: 'published',
    aiSuggested: false
  },
  {
    id: 'sp_002',
    posterId: 'poster_002',
    campaignId: 'camp_001',
    title: 'Exclusive Preview - TikTok',
    scheduledDate: '2026-07-05',
    scheduledTime: '18:00',
    channels: ['TikTok'],
    status: 'published',
    aiSuggested: true,
    aiConfidence: 88
  },
  {
    id: 'sp_003',
    posterId: 'poster_003',
    campaignId: 'camp_001',
    title: 'Fashion Tips - Carousel',
    scheduledDate: '2026-07-08',
    scheduledTime: '14:00',
    channels: ['Instagram'],
    status: 'scheduled',
    aiSuggested: true,
    aiConfidence: 92
  },
  {
    id: 'sp_004',
    posterId: 'poster_004',
    campaignId: 'camp_001',
    title: 'Limited Time Offer',
    scheduledDate: '2026-07-12',
    scheduledTime: '20:00',
    channels: ['Instagram', 'TikTok', 'Facebook'],
    status: 'scheduled',
    aiSuggested: false
  },
  {
    id: 'sp_005',
    posterId: 'poster_005',
    campaignId: 'camp_001',
    title: 'Customer Testimonial',
    scheduledDate: '2026-07-15',
    scheduledTime: '10:30',
    channels: ['Instagram', 'Facebook'],
    status: 'scheduled',
    aiSuggested: true,
    aiConfidence: 85
  },

  // August 2026
  {
    id: 'sp_006',
    posterId: 'poster_006',
    campaignId: 'camp_001',
    title: 'New Arrivals - August',
    scheduledDate: '2026-08-01',
    scheduledTime: '09:00',
    channels: ['Instagram'],
    status: 'scheduled',
    aiSuggested: false
  },
  {
    id: 'sp_007',
    posterId: 'poster_007',
    campaignId: 'camp_001',
    title: 'Style Guide - Blog Post',
    scheduledDate: '2026-08-05',
    scheduledTime: '11:00',
    channels: ['Facebook'],
    status: 'scheduled',
    aiSuggested: true,
    aiConfidence: 79
  },
  {
    id: 'sp_008',
    posterId: 'poster_008',
    campaignId: 'camp_001',
    title: 'End of Summer Sale',
    scheduledDate: '2026-08-20',
    scheduledTime: '15:00',
    channels: ['Instagram', 'TikTok', 'Facebook', 'Email'],
    status: 'draft',
    aiSuggested: false
  },
  {
    id: 'sp_009',
    posterId: 'poster_009',
    campaignId: 'camp_001',
    title: 'Back-to-School Preview',
    scheduledDate: '2026-08-25',
    scheduledTime: '12:00',
    channels: ['Instagram', 'TikTok'],
    status: 'draft',
    aiSuggested: true,
    aiConfidence: 81
  },

  // September 2026 - New Product Launch
  {
    id: 'sp_010',
    posterId: 'poster_010',
    campaignId: 'camp_003',
    title: 'Product Reveal',
    scheduledDate: '2026-09-01',
    scheduledTime: '10:00',
    channels: ['YouTube', 'Instagram'],
    status: 'scheduled',
    aiSuggested: false
  },
  {
    id: 'sp_011',
    posterId: 'poster_011',
    campaignId: 'camp_003',
    title: 'Feature Deep Dive',
    scheduledDate: '2026-09-05',
    scheduledTime: '19:00',
    channels: ['TikTok', 'Instagram'],
    status: 'draft',
    aiSuggested: true,
    aiConfidence: 86
  },
  {
    id: 'sp_012',
    posterId: 'poster_012',
    campaignId: 'camp_003',
    title: 'Customer First Look',
    scheduledDate: '2026-09-10',
    scheduledTime: '14:30',
    channels: ['Facebook', 'Instagram'],
    status: 'draft',
    aiSuggested: false
  },
  {
    id: 'sp_013',
    posterId: 'poster_013',
    campaignId: 'camp_003',
    title: 'How To Guide - Part 1',
    scheduledDate: '2026-09-15',
    scheduledTime: '11:00',
    channels: ['YouTube', 'Email'],
    status: 'draft',
    aiSuggested: true,
    aiConfidence: 88
  },

  // October 2026 - Halloween/Fall Campaign
  {
    id: 'sp_014',
    posterId: 'poster_014',
    campaignId: 'camp_001',
    title: 'Fall Collection Teaser',
    scheduledDate: '2026-10-01',
    scheduledTime: '09:00',
    channels: ['Instagram', 'TikTok'],
    status: 'draft',
    aiSuggested: false
  },
  {
    id: 'sp_015',
    posterId: 'poster_015',
    campaignId: 'camp_001',
    title: 'Halloween Special Edition',
    scheduledDate: '2026-10-15',
    scheduledTime: '17:00',
    channels: ['Instagram', 'Facebook', 'TikTok'],
    status: 'draft',
    aiSuggested: true,
    aiConfidence: 90
  },
  {
    id: 'sp_016',
    posterId: 'poster_016',
    campaignId: 'camp_001',
    title: 'Costume Ideas Post',
    scheduledDate: '2026-10-25',
    scheduledTime: '13:00',
    channels: ['Instagram', 'Pinterest'],
    status: 'draft',
    aiSuggested: false
  },

  // November 2026 - Black Friday Prep
  {
    id: 'sp_017',
    posterId: 'poster_017',
    campaignId: 'camp_002',
    title: 'Black Friday Early Bird',
    scheduledDate: '2026-11-01',
    scheduledTime: '10:00',
    channels: ['Email', 'Instagram'],
    status: 'draft',
    aiSuggested: false
  },
  {
    id: 'sp_018',
    posterId: 'poster_018',
    campaignId: 'camp_002',
    title: 'Thanksgiving Special',
    scheduledDate: '2026-11-24',
    scheduledTime: '12:00',
    channels: ['Facebook', 'Instagram'],
    status: 'draft',
    aiSuggested: true,
    aiConfidence: 84
  },
  {
    id: 'sp_019',
    posterId: 'poster_019',
    campaignId: 'camp_002',
    title: 'Black Friday Goes Live',
    scheduledDate: '2026-11-27',
    scheduledTime: '08:00',
    channels: ['Instagram', 'TikTok', 'Facebook', 'Email'],
    status: 'draft',
    aiSuggested: false
  },

  // December 2026 - Holiday Campaign
  {
    id: 'sp_020',
    posterId: 'poster_020',
    campaignId: 'camp_001',
    title: 'Holiday Collection Launch',
    scheduledDate: '2026-12-01',
    scheduledTime: '09:00',
    channels: ['Instagram', 'TikTok'],
    status: 'draft',
    aiSuggested: false
  }
];

export const MOCK_HOLIDAYS: HolidayEvent[] = [
  // July 2026
  { name: 'US Independence Day', date: '2026-07-04', category: 'holiday', emoji: '🇺🇸' },
  { name: 'Amazon Prime Day', date: '2026-07-13', category: 'event', emoji: '🛍️' },

  // August 2026
  { name: 'Back to School', date: '2026-08-15', category: 'event', emoji: '📚' },

  // September 2026
  { name: 'Labor Day (US)', date: '2026-09-07', category: 'holiday', emoji: '👷' },
  { name: 'Fall Equinox', date: '2026-09-22', category: 'awareness', emoji: '🍂' },

  // October 2026
  { name: 'Halloween', date: '2026-10-31', category: 'holiday', emoji: '🎃' },

  // November 2026
  { name: 'Veterans Day', date: '2026-11-11', category: 'holiday', emoji: '🇺🇸' },
  { name: 'Thanksgiving', date: '2026-11-26', category: 'holiday', emoji: '🦃' },
  { name: 'Black Friday', date: '2026-11-27', category: 'event', emoji: '🛒' },
  { name: 'Cyber Monday', date: '2026-11-30', category: 'event', emoji: '💻' },

  // December 2026
  { name: 'Christmas', date: '2026-12-25', category: 'holiday', emoji: '🎄' },
  { name: 'New Year\'s Eve', date: '2026-12-31', category: 'holiday', emoji: '🎉' }
];

export function getPostsForDate(date: string): ScheduledPost[] {
  return MOCK_SCHEDULED_POSTS.filter(post => post.scheduledDate === date).sort(
    (a, b) => (a.scheduledTime || '00:00').localeCompare(b.scheduledTime || '00:00')
  );
}

export function getPostsForMonth(year: number, month: number): ScheduledPost[] {
  return MOCK_SCHEDULED_POSTS.filter(post => {
    const postDate = new Date(post.scheduledDate);
    return postDate.getFullYear() === year && postDate.getMonth() === month;
  });
}

export function getPostsForWeek(startDate: Date): ScheduledPost[] {
  const endDate = new Date(startDate);
  endDate.setDate(endDate.getDate() + 6);

  return MOCK_SCHEDULED_POSTS.filter(post => {
    const postDate = new Date(post.scheduledDate);
    return postDate >= startDate && postDate <= endDate;
  }).sort(
    (a, b) => new Date(a.scheduledDate).getTime() - new Date(b.scheduledDate).getTime()
  );
}

export function getHolidaysForMonth(year: number, month: number): HolidayEvent[] {
  return MOCK_HOLIDAYS.filter(holiday => {
    const holidayDate = new Date(holiday.date);
    return holidayDate.getFullYear() === year && holidayDate.getMonth() === month;
  });
}

export function getHolidayForDate(date: string): HolidayEvent | undefined {
  return MOCK_HOLIDAYS.find(holiday => holiday.date === date);
}

export function formatDateForDisplay(date: string): string {
  return new Date(date).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  });
}

export function formatTimeForDisplay(time?: string): string {
  if (!time) return 'All day';
  const [hours, minutes] = time.split(':');
  const hour = parseInt(hours);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${minutes} ${ampm}`;
}

export function getChannelColor(channel: string): string {
  const colors: Record<string, string> = {
    'Instagram': '#E1306C',
    'Facebook': '#4267B2',
    'TikTok': '#000000',
    'Twitter': '#1DA1F2',
    'LinkedIn': '#0077B5',
    'Pinterest': '#E60023',
    'YouTube': '#FF0000',
    'Email': '#EA4335',
    'WhatsApp': '#25D366',
    'SMS': '#3366FF'
  };
  return colors[channel] || '#888888';
}

export function getStatusColor(status: ScheduledPost['status']): string {
  const colors: Record<ScheduledPost['status'], string> = {
    'draft': '#8B7355',
    'scheduled': '#6B2BF2',
    'published': '#1F9D6B',
    'failed': '#E23B3B'
  };
  return colors[status];
}
