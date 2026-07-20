/* Mock campaign data for Phase 8 Campaign Builder */

export interface CampaignMilestone {
  name: string;
  date: string;
  status: 'pending' | 'completed';
}

export interface CampaignMetrics {
  impressions: number;
  clicks: number;
  conversions: number;
  engagementRate: number;
}

export interface CampaignGoals {
  reach?: number;
  engagement?: number;
  conversions?: number;
  sales?: number;
}

export interface Campaign {
  id: string;
  name: string;
  description: string;
  status: 'draft' | 'active' | 'scheduled' | 'completed' | 'paused';
  objective: string;
  targetAudience: string;
  startDate: string;
  endDate: string;
  budget?: number;
  channels: string[];
  goals: CampaignGoals;
  posters: CampaignPoster[];
  milestones: CampaignMilestone[];
  metrics: CampaignMetrics;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignPoster {
  id: string;
  title: string;
  format: string;
  status: 'draft' | 'published' | 'scheduled';
  scheduledDate?: string;
  thumbnail?: string;
}

export const MOCK_CAMPAIGNS: Campaign[] = [
  {
    id: 'camp_001',
    name: 'Summer Collection 2026',
    description: 'Launch new summer fashion line across all channels',
    status: 'active',
    objective: 'Drive 40% increase in online sales',
    targetAudience: 'Fashion-conscious women 25-45',
    startDate: '2026-07-01',
    endDate: '2026-08-31',
    budget: 5000,
    channels: ['Instagram', 'TikTok', 'Facebook', 'Email'],
    goals: {
      reach: 100000,
      engagement: 5000,
      conversions: 250,
      sales: 25000
    },
    posters: [
      { id: 'poster_001', title: 'Summer Vibes - Instagram', format: 'Instagram Feed (1080x1350)', status: 'published', scheduledDate: '2026-07-05' },
      { id: 'poster_002', title: 'Collection Highlights - TikTok', format: 'TikTok (1080x1920)', status: 'published', scheduledDate: '2026-07-08' },
      { id: 'poster_003', title: 'Fashion Tips - Carousel', format: 'Instagram Carousel (1080x1350)', status: 'scheduled', scheduledDate: '2026-07-15' },
      { id: 'poster_004', title: 'Limited Offer - Story', format: 'Instagram Story (1080x1920)', status: 'draft' }
    ],
    milestones: [
      { name: 'Campaign Kickoff', date: '2026-07-01', status: 'completed' },
      { name: 'Content Launch', date: '2026-07-10', status: 'completed' },
      { name: 'Mid-Campaign Review', date: '2026-07-25', status: 'pending' },
      { name: 'Final Push', date: '2026-08-15', status: 'pending' }
    ],
    metrics: {
      impressions: 45000,
      clicks: 2200,
      conversions: 98,
      engagementRate: 0.049
    },
    createdAt: '2026-06-15',
    updatedAt: '2026-07-20'
  },
  {
    id: 'camp_002',
    name: 'Black Friday Prep 2026',
    description: 'Year-round preparation for Black Friday mega sale',
    status: 'scheduled',
    objective: 'Maximize Black Friday sales with early engagement',
    targetAudience: 'Deal hunters and repeat customers',
    startDate: '2026-10-01',
    endDate: '2026-11-30',
    budget: 8000,
    channels: ['Instagram', 'Facebook', 'Email', 'SMS'],
    goals: {
      reach: 250000,
      engagement: 12500,
      conversions: 1200,
      sales: 150000
    },
    posters: [
      { id: 'poster_005', title: 'Teaser Campaign', format: 'Instagram Feed (1080x1350)', status: 'draft' },
      { id: 'poster_006', title: 'Early Bird Notification', format: 'Email Banner (600x400)', status: 'draft' }
    ],
    milestones: [
      { name: 'Teaser Launch', date: '2026-10-01', status: 'pending' },
      { name: 'Early Access Period', date: '2026-11-15', status: 'pending' },
      { name: 'Black Friday Goes Live', date: '2026-11-24', status: 'pending' },
      { name: 'Campaign Wrap-up', date: '2026-11-30', status: 'pending' }
    ],
    metrics: {
      impressions: 0,
      clicks: 0,
      conversions: 0,
      engagementRate: 0
    },
    createdAt: '2026-04-20',
    updatedAt: '2026-07-20'
  },
  {
    id: 'camp_003',
    name: 'New Product Launch - Q3',
    description: 'Launch three new product categories with integrated marketing',
    status: 'active',
    objective: 'Achieve 10,000 units sold in first month',
    targetAudience: 'Tech-savvy women 18-35, early adopters',
    startDate: '2026-07-15',
    endDate: '2026-09-15',
    budget: 12000,
    channels: ['Instagram', 'TikTok', 'YouTube', 'Email', 'Facebook'],
    goals: {
      reach: 500000,
      engagement: 25000,
      conversions: 2000,
      sales: 250000
    },
    posters: [
      { id: 'poster_007', title: 'Product Reveal - TikTok', format: 'TikTok (1080x1920)', status: 'published', scheduledDate: '2026-07-15' },
      { id: 'poster_008', title: 'Feature Breakdown - YouTube', format: 'YouTube Thumbnail (1280x720)', status: 'published', scheduledDate: '2026-07-18' },
      { id: 'poster_009', title: 'Customer Testimonial', format: 'Instagram Reel (1080x1920)', status: 'published', scheduledDate: '2026-07-22' },
      { id: 'poster_010', title: 'Behind the Scenes', format: 'Instagram Story (1080x1920)', status: 'scheduled', scheduledDate: '2026-07-29' },
      { id: 'poster_011', title: 'How-To Guide', format: 'Instagram Feed (1080x1350)', status: 'scheduled', scheduledDate: '2026-08-05' }
    ],
    milestones: [
      { name: 'Product Photography Complete', date: '2026-07-10', status: 'completed' },
      { name: 'Launch Day', date: '2026-07-15', status: 'completed' },
      { name: 'Week 2 Push', date: '2026-07-22', status: 'pending' },
      { name: 'Mid-Month Review', date: '2026-08-01', status: 'pending' },
      { name: 'Final Week Blitz', date: '2026-09-08', status: 'pending' }
    ],
    metrics: {
      impressions: 125000,
      clicks: 8900,
      conversions: 1250,
      engagementRate: 0.071
    },
    createdAt: '2026-05-10',
    updatedAt: '2026-07-20'
  },
  {
    id: 'camp_004',
    name: 'Spring Clearance 2026',
    description: 'End of season clearance sale for spring inventory',
    status: 'completed',
    objective: 'Clear 80% of spring inventory',
    targetAudience: 'Price-conscious shoppers',
    startDate: '2026-04-01',
    endDate: '2026-05-31',
    budget: 3000,
    channels: ['Instagram', 'Facebook', 'Email'],
    goals: {
      reach: 75000,
      engagement: 3000,
      conversions: 450,
      sales: 18000
    },
    posters: [
      { id: 'poster_012', title: 'Clearance Announcement', format: 'Instagram Feed (1080x1350)', status: 'published', scheduledDate: '2026-04-01' },
      { id: 'poster_013', title: 'Week 1 Deals', format: 'Facebook (1200x628)', status: 'published', scheduledDate: '2026-04-05' },
      { id: 'poster_014', title: 'Flash Sale', format: 'Instagram Story (1080x1920)', status: 'published', scheduledDate: '2026-04-20' },
      { id: 'poster_015', title: 'Final Days', format: 'Email Banner (600x400)', status: 'published', scheduledDate: '2026-05-25' }
    ],
    milestones: [
      { name: 'Clearance Begins', date: '2026-04-01', status: 'completed' },
      { name: 'Mid-Season Push', date: '2026-04-15', status: 'completed' },
      { name: 'Final Week', date: '2026-05-25', status: 'completed' },
      { name: 'Campaign Ends', date: '2026-05-31', status: 'completed' }
    ],
    metrics: {
      impressions: 82000,
      clicks: 4100,
      conversions: 438,
      engagementRate: 0.050
    },
    createdAt: '2026-02-15',
    updatedAt: '2026-05-31'
  }
];

export function getCampaignById(id: string): Campaign | undefined {
  return MOCK_CAMPAIGNS.find(c => c.id === id);
}

export function getCampaignsByStatus(status: Campaign['status']): Campaign[] {
  return MOCK_CAMPAIGNS.filter(c => c.status === status);
}

export function getProgressPercentage(campaign: Campaign): number {
  const start = new Date(campaign.startDate).getTime();
  const end = new Date(campaign.endDate).getTime();
  const now = new Date().getTime();

  if (now >= end) return 100;
  if (now <= start) return 0;

  return Math.round(((now - start) / (end - start)) * 100);
}
