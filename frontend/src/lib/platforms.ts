/* Platform definitions and specifications for Phase 10 Multi-Platform Generation */

export interface FormatSpec {
  id: string;
  name: string;
  width: number;
  height: number;
  aspectRatio: string;
  category: 'feed' | 'story' | 'cover' | 'thumbnail' | 'banner' | 'reel' | 'carousel' | 'video';
  recommendations: string[];
}

export interface Platform {
  id: string;
  name: string;
  icon: string;
  color: string;
  formats: FormatSpec[];
  enabled: boolean;
  chromeStyle: 'instagram' | 'facebook' | 'tiktok' | 'linkedin' | 'youtube' | 'pinterest' | 'google';
}

export const PLATFORM_FORMATS: Record<string, FormatSpec[]> = {
  instagram: [
    {
      id: 'ig_feed',
      name: 'Feed Post',
      width: 1080,
      height: 1350,
      aspectRatio: '4:5',
      category: 'feed',
      recommendations: ['Square image', 'Portrait orientation', 'Face prominent in center']
    },
    {
      id: 'ig_stories',
      name: 'Stories',
      width: 1080,
      height: 1920,
      aspectRatio: '9:16',
      category: 'story',
      recommendations: ['Full vertical format', 'Text in top/bottom safe area', 'Bright colors']
    },
    {
      id: 'ig_reels',
      name: 'Reels',
      width: 1080,
      height: 1920,
      aspectRatio: '9:16',
      category: 'reel',
      recommendations: ['Vertical video format', 'First 3 seconds captivating', 'Captions recommended']
    },
    {
      id: 'ig_carousel',
      name: 'Carousel',
      width: 1080,
      height: 1350,
      aspectRatio: '4:5',
      category: 'carousel',
      recommendations: ['Multiple images', 'Each slide 1080×1350px', 'Consistent branding']
    },
    {
      id: 'ig_igtv',
      name: 'IGTV',
      width: 1080,
      height: 1920,
      aspectRatio: '9:16',
      category: 'video',
      recommendations: ['Vertical video', 'Minimum 15 seconds', 'Engaging thumbnail']
    }
  ],
  facebook: [
    {
      id: 'fb_feed',
      name: 'Feed Post',
      width: 1200,
      height: 628,
      aspectRatio: '1.91:1',
      category: 'feed',
      recommendations: ['Landscape format', 'Text in center', 'Avoid thin text']
    },
    {
      id: 'fb_stories',
      name: 'Stories',
      width: 1080,
      height: 1920,
      aspectRatio: '9:16',
      category: 'story',
      recommendations: ['Full vertical', 'Text overlay friendly', 'Bright background']
    },
    {
      id: 'fb_cover',
      name: 'Cover Image',
      width: 820,
      height: 312,
      aspectRatio: '2.63:1',
      category: 'cover',
      recommendations: ['Page header image', 'Logo placement on left', 'High quality']
    },
    {
      id: 'fb_link_preview',
      name: 'Link Preview',
      width: 1200,
      height: 630,
      aspectRatio: '1.91:1',
      category: 'feed',
      recommendations: ['Open Graph optimized', 'Clear title text', 'Call to action visible']
    }
  ],
  tiktok: [
    {
      id: 'tt_video',
      name: 'Video',
      width: 1080,
      height: 1920,
      aspectRatio: '9:16',
      category: 'video',
      recommendations: ['Vertical format', 'Hook in first second', 'Trending sounds/music']
    },
    {
      id: 'tt_thumbnail',
      name: 'Thumbnail',
      width: 960,
      height: 1280,
      aspectRatio: '3:4',
      category: 'thumbnail',
      recommendations: ['High contrast', 'Face or action focused', 'Bold text if needed']
    },
    {
      id: 'tt_cover',
      name: 'Cover',
      width: 1080,
      height: 1920,
      aspectRatio: '9:16',
      category: 'cover',
      recommendations: ['Profile cover image', 'Brand identity clear', 'Vertical orientation']
    }
  ],
  linkedin: [
    {
      id: 'li_feed',
      name: 'Feed Post',
      width: 1200,
      height: 627,
      aspectRatio: '1.91:1',
      category: 'feed',
      recommendations: ['Professional tone', 'Industry relevant', 'Thought leadership']
    },
    {
      id: 'li_article',
      name: 'Article Cover',
      width: 1200,
      height: 627,
      aspectRatio: '1.91:1',
      category: 'cover',
      recommendations: ['Professional design', 'Title readable at small size', 'Corporate colors']
    },
    {
      id: 'li_banner',
      name: 'Banner',
      width: 1500,
      height: 500,
      aspectRatio: '3:1',
      category: 'banner',
      recommendations: ['Company header', 'Logo placement centered', 'LinkedIn blue compatible']
    }
  ],
  youtube: [
    {
      id: 'yt_thumbnail',
      name: 'Video Thumbnail',
      width: 1280,
      height: 720,
      aspectRatio: '16:9',
      category: 'thumbnail',
      recommendations: ['Faces with expressions', 'Bold text overlay', 'High contrast colors']
    },
    {
      id: 'yt_banner',
      name: 'Channel Banner',
      width: 2560,
      height: 1440,
      aspectRatio: '16:9',
      category: 'banner',
      recommendations: ['Brand logo included', 'Safe area: 1235×338px', 'Professional design']
    },
    {
      id: 'yt_cover',
      name: 'Video Cover',
      width: 1280,
      height: 720,
      aspectRatio: '16:9',
      category: 'cover',
      recommendations: ['Call to action text', 'Clear subject', 'Readable at thumbnail size']
    }
  ],
  pinterest: [
    {
      id: 'pin_vertical',
      name: 'Vertical Pin',
      width: 1000,
      height: 1500,
      aspectRatio: '2:3',
      category: 'feed',
      recommendations: ['Portrait format', 'Text in top/bottom', 'Minimum padding 50px']
    },
    {
      id: 'pin_idea',
      name: 'Idea Pin',
      width: 1000,
      height: 1500,
      aspectRatio: '2:3',
      category: 'feed',
      recommendations: ['Multi-slide format', 'Engaging sequence', 'Text overlay on images']
    },
    {
      id: 'pin_carousel',
      name: 'Carousel',
      width: 1000,
      height: 1500,
      aspectRatio: '2:3',
      category: 'carousel',
      recommendations: ['Multiple pins', 'Cohesive theme', 'CTAssistant obvious']
    }
  ],
  google: [
    {
      id: 'gb_cover',
      name: 'Cover Photo',
      width: 1080,
      height: 608,
      aspectRatio: '16:9',
      category: 'cover',
      recommendations: ['Business photo', 'Logo or storefront', 'Professional quality']
    },
    {
      id: 'gb_profile',
      name: 'Profile Photo',
      width: 500,
      height: 500,
      aspectRatio: '1:1',
      category: 'feed',
      recommendations: ['Square format', 'Logo or headshot', 'Professional appearance']
    },
    {
      id: 'gb_post',
      name: 'Post Image',
      width: 1080,
      height: 608,
      aspectRatio: '16:9',
      category: 'feed',
      recommendations: ['Business update image', 'Text overlay friendly', 'Clear message']
    }
  ]
};

export const PLATFORMS: Platform[] = [
  {
    id: 'instagram',
    name: 'Instagram',
    icon: 'instagram',
    color: '#E1306C',
    formats: PLATFORM_FORMATS.instagram,
    enabled: true,
    chromeStyle: 'instagram'
  },
  {
    id: 'facebook',
    name: 'Facebook',
    icon: 'facebook',
    color: '#4267B2',
    formats: PLATFORM_FORMATS.facebook,
    enabled: true,
    chromeStyle: 'facebook'
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    icon: 'tiktok',
    color: '#000000',
    formats: PLATFORM_FORMATS.tiktok,
    enabled: true,
    chromeStyle: 'tiktok'
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    icon: 'linkedin',
    color: '#0077B5',
    formats: PLATFORM_FORMATS.linkedin,
    enabled: true,
    chromeStyle: 'linkedin'
  },
  {
    id: 'youtube',
    name: 'YouTube',
    icon: 'youtube',
    color: '#FF0000',
    formats: PLATFORM_FORMATS.youtube,
    enabled: true,
    chromeStyle: 'youtube'
  },
  {
    id: 'pinterest',
    name: 'Pinterest',
    icon: 'pinterest',
    color: '#E60023',
    formats: PLATFORM_FORMATS.pinterest,
    enabled: true,
    chromeStyle: 'pinterest'
  },
  {
    id: 'google',
    name: 'Google Business',
    icon: 'google',
    color: '#4285F4',
    formats: PLATFORM_FORMATS.google,
    enabled: true,
    chromeStyle: 'google'
  }
];

export function getPlatform(platformId: string): Platform | undefined {
  return PLATFORMS.find(p => p.id === platformId);
}

export function getFormat(platformId: string, formatId: string): FormatSpec | undefined {
  const platform = getPlatform(platformId);
  return platform?.formats.find(f => f.id === formatId);
}

export function getFormatsByCategory(platformId: string, category: FormatSpec['category']): FormatSpec[] {
  const platform = getPlatform(platformId);
  return platform?.formats.filter(f => f.category === category) || [];
}

export function calculatePreviewDimensions(width: number, height: number, maxWidth: number, maxHeight: number) {
  const aspectRatio = width / height;
  let displayWidth = maxWidth;
  let displayHeight = displayWidth / aspectRatio;

  if (displayHeight > maxHeight) {
    displayHeight = maxHeight;
    displayWidth = displayHeight * aspectRatio;
  }

  return { width: displayWidth, height: displayHeight };
}

export function getAspectRatioValue(ratio: string): number {
  const [w, h] = ratio.split(':').map(Number);
  return w / h;
}
