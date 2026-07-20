/* Mock generated posts data for Phase 10 Multi-Platform Generation */

export interface GeneratedPost {
  id: string;
  originalPostId: string;
  campaignId: string;
  platformId: string;
  formatId: string;
  title: string;
  description?: string;
  width: number;
  height: number;
  aspectRatio: string;
  status: 'generating' | 'ready' | 'failed';
  createdAt: string;
  error?: string;
}

export const MOCK_GENERATED_POSTS: GeneratedPost[] = [
  // Instagram Posts - Summer Collection Campaign
  {
    id: 'gp_001',
    originalPostId: 'poster_001',
    campaignId: 'camp_001',
    platformId: 'instagram',
    formatId: 'ig_feed',
    title: 'Summer Vibes - Instagram Feed',
    description: 'Main campaign visual for Instagram feed',
    width: 1080,
    height: 1350,
    aspectRatio: '4:5',
    status: 'ready',
    createdAt: '2026-07-20T10:00:00Z'
  },
  {
    id: 'gp_002',
    originalPostId: 'poster_001',
    campaignId: 'camp_001',
    platformId: 'instagram',
    formatId: 'ig_stories',
    title: 'Summer Vibes - Instagram Stories',
    description: 'Vertical format for Stories',
    width: 1080,
    height: 1920,
    aspectRatio: '9:16',
    status: 'ready',
    createdAt: '2026-07-20T10:00:00Z'
  },
  {
    id: 'gp_003',
    originalPostId: 'poster_001',
    campaignId: 'camp_001',
    platformId: 'instagram',
    formatId: 'ig_reels',
    title: 'Summer Vibes - Instagram Reels',
    description: 'Video format for Reels',
    width: 1080,
    height: 1920,
    aspectRatio: '9:16',
    status: 'ready',
    createdAt: '2026-07-20T10:00:00Z'
  },

  // Facebook Posts - Summer Collection Campaign
  {
    id: 'gp_004',
    originalPostId: 'poster_001',
    campaignId: 'camp_001',
    platformId: 'facebook',
    formatId: 'fb_feed',
    title: 'Summer Vibes - Facebook Feed',
    description: 'Landscape format for Facebook',
    width: 1200,
    height: 628,
    aspectRatio: '1.91:1',
    status: 'ready',
    createdAt: '2026-07-20T10:00:00Z'
  },
  {
    id: 'gp_005',
    originalPostId: 'poster_001',
    campaignId: 'camp_001',
    platformId: 'facebook',
    formatId: 'fb_stories',
    title: 'Summer Vibes - Facebook Stories',
    description: 'Vertical format for Stories',
    width: 1080,
    height: 1920,
    aspectRatio: '9:16',
    status: 'ready',
    createdAt: '2026-07-20T10:00:00Z'
  },

  // TikTok Posts
  {
    id: 'gp_006',
    originalPostId: 'poster_001',
    campaignId: 'camp_001',
    platformId: 'tiktok',
    formatId: 'tt_video',
    title: 'Summer Vibes - TikTok Video',
    description: 'Vertical video format for TikTok',
    width: 1080,
    height: 1920,
    aspectRatio: '9:16',
    status: 'ready',
    createdAt: '2026-07-20T10:00:00Z'
  },
  {
    id: 'gp_007',
    originalPostId: 'poster_001',
    campaignId: 'camp_001',
    platformId: 'tiktok',
    formatId: 'tt_thumbnail',
    title: 'Summer Vibes - TikTok Thumbnail',
    description: 'Thumbnail preview',
    width: 960,
    height: 1280,
    aspectRatio: '3:4',
    status: 'ready',
    createdAt: '2026-07-20T10:00:00Z'
  },

  // LinkedIn Posts
  {
    id: 'gp_008',
    originalPostId: 'poster_001',
    campaignId: 'camp_001',
    platformId: 'linkedin',
    formatId: 'li_feed',
    title: 'Summer Vibes - LinkedIn Feed',
    description: 'Professional format for LinkedIn',
    width: 1200,
    height: 627,
    aspectRatio: '1.91:1',
    status: 'ready',
    createdAt: '2026-07-20T10:00:00Z'
  },

  // YouTube Thumbnail
  {
    id: 'gp_009',
    originalPostId: 'poster_001',
    campaignId: 'camp_001',
    platformId: 'youtube',
    formatId: 'yt_thumbnail',
    title: 'Summer Vibes - YouTube Thumbnail',
    description: 'Video thumbnail for YouTube',
    width: 1280,
    height: 720,
    aspectRatio: '16:9',
    status: 'ready',
    createdAt: '2026-07-20T10:00:00Z'
  },

  // Pinterest Pins
  {
    id: 'gp_010',
    originalPostId: 'poster_001',
    campaignId: 'camp_001',
    platformId: 'pinterest',
    formatId: 'pin_vertical',
    title: 'Summer Vibes - Pinterest Pin',
    description: 'Vertical pin format for Pinterest',
    width: 1000,
    height: 1500,
    aspectRatio: '2:3',
    status: 'ready',
    createdAt: '2026-07-20T10:00:00Z'
  },

  // Google Business Posts
  {
    id: 'gp_011',
    originalPostId: 'poster_001',
    campaignId: 'camp_001',
    platformId: 'google',
    formatId: 'gb_cover',
    title: 'Summer Vibes - Google Business Cover',
    description: 'Cover photo for Google Business',
    width: 1080,
    height: 608,
    aspectRatio: '16:9',
    status: 'ready',
    createdAt: '2026-07-20T10:00:00Z'
  },

  // Second poster - Product Launch Campaign
  {
    id: 'gp_012',
    originalPostId: 'poster_010',
    campaignId: 'camp_003',
    platformId: 'instagram',
    formatId: 'ig_feed',
    title: 'Product Reveal - Instagram Feed',
    description: 'Product launch visual',
    width: 1080,
    height: 1350,
    aspectRatio: '4:5',
    status: 'ready',
    createdAt: '2026-07-20T11:15:00Z'
  },
  {
    id: 'gp_013',
    originalPostId: 'poster_010',
    campaignId: 'camp_003',
    platformId: 'youtube',
    formatId: 'yt_thumbnail',
    title: 'Product Reveal - YouTube Thumbnail',
    description: 'Video thumbnail',
    width: 1280,
    height: 720,
    aspectRatio: '16:9',
    status: 'ready',
    createdAt: '2026-07-20T11:15:00Z'
  },
  {
    id: 'gp_014',
    originalPostId: 'poster_010',
    campaignId: 'camp_003',
    platformId: 'tiktok',
    formatId: 'tt_video',
    title: 'Product Reveal - TikTok Video',
    description: 'Vertical video',
    width: 1080,
    height: 1920,
    aspectRatio: '9:16',
    status: 'ready',
    createdAt: '2026-07-20T11:15:00Z'
  },
  {
    id: 'gp_015',
    originalPostId: 'poster_010',
    campaignId: 'camp_003',
    platformId: 'facebook',
    formatId: 'fb_feed',
    title: 'Product Reveal - Facebook Feed',
    description: 'Landscape format',
    width: 1200,
    height: 628,
    aspectRatio: '1.91:1',
    status: 'ready',
    createdAt: '2026-07-20T11:15:00Z'
  },
  {
    id: 'gp_016',
    originalPostId: 'poster_010',
    campaignId: 'camp_003',
    platformId: 'linkedin',
    formatId: 'li_feed',
    title: 'Product Reveal - LinkedIn Feed',
    description: 'Professional format',
    width: 1200,
    height: 627,
    aspectRatio: '1.91:1',
    status: 'ready',
    createdAt: '2026-07-20T11:15:00Z'
  },
  {
    id: 'gp_017',
    originalPostId: 'poster_010',
    campaignId: 'camp_003',
    platformId: 'pinterest',
    formatId: 'pin_vertical',
    title: 'Product Reveal - Pinterest Pin',
    description: 'Vertical pin',
    width: 1000,
    height: 1500,
    aspectRatio: '2:3',
    status: 'ready',
    createdAt: '2026-07-20T11:15:00Z'
  },

  // Failed generation example
  {
    id: 'gp_018',
    originalPostId: 'poster_002',
    campaignId: 'camp_001',
    platformId: 'instagram',
    formatId: 'ig_carousel',
    title: 'Collection Highlights - Instagram Carousel',
    description: 'Failed to generate',
    width: 1080,
    height: 1350,
    aspectRatio: '4:5',
    status: 'failed',
    createdAt: '2026-07-20T09:30:00Z',
    error: 'Insufficient text contrast on carousel slide 2'
  },

  // Generating example
  {
    id: 'gp_019',
    originalPostId: 'poster_003',
    campaignId: 'camp_001',
    platformId: 'facebook',
    formatId: 'fb_link_preview',
    title: 'Fashion Tips - Facebook Link Preview',
    description: 'Currently generating...',
    width: 1200,
    height: 630,
    aspectRatio: '1.91:1',
    status: 'generating',
    createdAt: '2026-07-20T12:00:00Z'
  }
];

export function getGeneratedPostsByOriginal(originalPostId: string): GeneratedPost[] {
  return MOCK_GENERATED_POSTS.filter(p => p.originalPostId === originalPostId);
}

export function getGeneratedPostsByPlatform(platformId: string): GeneratedPost[] {
  return MOCK_GENERATED_POSTS.filter(p => p.platformId === platformId);
}

export function getGeneratedPostsByStatus(status: GeneratedPost['status']): GeneratedPost[] {
  return MOCK_GENERATED_POSTS.filter(p => p.status === status);
}

export function getGeneratedPost(id: string): GeneratedPost | undefined {
  return MOCK_GENERATED_POSTS.find(p => p.id === id);
}

export function countByStatus() {
  return {
    ready: MOCK_GENERATED_POSTS.filter(p => p.status === 'ready').length,
    generating: MOCK_GENERATED_POSTS.filter(p => p.status === 'generating').length,
    failed: MOCK_GENERATED_POSTS.filter(p => p.status === 'failed').length
  };
}

export function countByPlatform(platformId: string) {
  const posts = getGeneratedPostsByPlatform(platformId);
  return {
    ready: posts.filter(p => p.status === 'ready').length,
    generating: posts.filter(p => p.status === 'generating').length,
    failed: posts.filter(p => p.status === 'failed').length,
    total: posts.length
  };
}
