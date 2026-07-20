/* Mock AI design suggestions for Phase 11 AI Design Assistant */

export interface DesignChange {
  element: 'headline' | 'body' | 'cta' | 'image' | 'spacing' | 'color' | 'font';
  property: string;
  currentValue: string | number;
  suggestedValue: string | number;
  impact: 'high' | 'medium' | 'low';
}

export interface Suggestion {
  id: string;
  category: 'design' | 'brand' | 'engagement' | 'platform';
  title: string;
  description: string;
  reason: string;
  changes: DesignChange[];
  priority: 'high' | 'medium' | 'low';
  confidence: number;
  appliedAt?: string;
}

export interface DesignMetrics {
  readabilityScore: number;
  brandConsistency: number;
  engagementScore: number;
  platformScore: number;
}

export const MOCK_SUGGESTIONS: Suggestion[] = [
  // Design Category - High Priority
  {
    id: 'sg_001',
    category: 'design',
    title: 'Increase headline size',
    description: 'Make headline 20-30% larger for better readability',
    reason: 'Current size makes text hard to read at social media preview size',
    changes: [
      { element: 'headline', property: 'fontSize', currentValue: 32, suggestedValue: 48, impact: 'high' }
    ],
    priority: 'high',
    confidence: 94
  },
  {
    id: 'sg_002',
    category: 'design',
    title: 'Improve text contrast',
    description: 'Use darker text on light background or vice versa',
    reason: 'Current contrast ratio is 3.2:1, recommended is 4.5:1 for WCAG AA',
    changes: [
      { element: 'headline', property: 'color', currentValue: '#666666', suggestedValue: '#000000', impact: 'high' }
    ],
    priority: 'high',
    confidence: 92
  },
  {
    id: 'sg_003',
    category: 'design',
    title: 'Add more white space',
    description: 'Increase padding around main elements',
    reason: 'Dense layout makes design feel cluttered and reduces focus',
    changes: [
      { element: 'spacing', property: 'padding', currentValue: 12, suggestedValue: 20, impact: 'medium' }
    ],
    priority: 'medium',
    confidence: 88
  },

  // Brand Category - High Priority
  {
    id: 'sg_004',
    category: 'brand',
    title: 'Apply brand primary color',
    description: 'Use brand color (#E6197C) for headline',
    reason: 'Aligns with brand guidelines and increases brand recognition by 40%',
    changes: [
      { element: 'headline', property: 'color', currentValue: '#000000', suggestedValue: '#E6197C', impact: 'high' }
    ],
    priority: 'high',
    confidence: 96
  },
  {
    id: 'sg_005',
    category: 'brand',
    title: 'Use brand font',
    description: 'Apply Bricolage Grotesque to headline (brand display font)',
    reason: 'Current generic sans-serif loses brand identity and recognition',
    changes: [
      { element: 'headline', property: 'fontFamily', currentValue: 'Arial', suggestedValue: 'Bricolage Grotesque', impact: 'high' }
    ],
    priority: 'high',
    confidence: 93
  },
  {
    id: 'sg_006',
    category: 'brand',
    title: 'Verify color compliance',
    description: 'Check all colors against brand palette',
    reason: 'Design uses 4 colors; brand allows only 3 primary + neutrals',
    changes: [
      { element: 'color', property: 'usage', currentValue: 4, suggestedValue: 3, impact: 'medium' }
    ],
    priority: 'medium',
    confidence: 89
  },

  // Engagement Category
  {
    id: 'sg_007',
    category: 'engagement',
    title: 'Make CTA more prominent',
    description: 'Increase button size and add contrast',
    reason: 'Current CTA button is too small (40px) and blends with background',
    changes: [
      { element: 'cta', property: 'size', currentValue: 40, suggestedValue: 60, impact: 'high' },
      { element: 'cta', property: 'backgroundColor', currentValue: '#CCCCCC', suggestedValue: '#E6197C', impact: 'high' }
    ],
    priority: 'high',
    confidence: 91
  },
  {
    id: 'sg_008',
    category: 'engagement',
    title: 'Add visual hierarchy',
    description: 'Make headline significantly larger than body text',
    reason: 'Currently headline (32px) to body (14px) ratio is too small',
    changes: [
      { element: 'headline', property: 'fontSize', currentValue: 32, suggestedValue: 56, impact: 'high' },
      { element: 'body', property: 'fontSize', currentValue: 14, suggestedValue: 16, impact: 'medium' }
    ],
    priority: 'high',
    confidence: 94
  },
  {
    id: 'sg_009',
    category: 'engagement',
    title: 'Enhance emotional appeal',
    description: 'Add warmth through color and composition',
    reason: 'Current design feels corporate; adding warmth increases engagement',
    changes: [
      { element: 'color', property: 'tone', currentValue: 'cool', suggestedValue: 'warm', impact: 'medium' }
    ],
    priority: 'medium',
    confidence: 79
  },
  {
    id: 'sg_010',
    category: 'engagement',
    title: 'Emphasize key message',
    description: 'Highlight main value proposition with visual emphasis',
    reason: 'Key benefit is buried in body text; should be more prominent',
    changes: [
      { element: 'headline', property: 'fontWeight', currentValue: 600, suggestedValue: 800, impact: 'medium' }
    ],
    priority: 'medium',
    confidence: 87
  },

  // Platform Optimization
  {
    id: 'sg_011',
    category: 'platform',
    title: 'Optimize for Instagram',
    description: 'Adjust safe zones for Instagram grid display',
    reason: 'Instagram adds padding on feed posts; text near edges may be cut off',
    changes: [
      { element: 'spacing', property: 'margin', currentValue: 8, suggestedValue: 16, impact: 'medium' }
    ],
    priority: 'medium',
    confidence: 85
  },
  {
    id: 'sg_012',
    category: 'platform',
    title: 'Mobile-friendly text size',
    description: 'Increase text sizes for mobile viewing',
    reason: 'Current sizes are hard to read on mobile (< 12px becomes unreadable)',
    changes: [
      { element: 'body', property: 'fontSize', currentValue: 14, suggestedValue: 18, impact: 'high' }
    ],
    priority: 'high',
    confidence: 92
  },
  {
    id: 'sg_013',
    category: 'platform',
    title: 'LinkedIn professional tone',
    description: 'Use professional colors and serif fonts',
    reason: 'LinkedIn audiences prefer professional, formal design aesthetic',
    changes: [
      { element: 'font', property: 'family', currentValue: 'sans-serif', suggestedValue: 'serif', impact: 'medium' }
    ],
    priority: 'medium',
    confidence: 81
  },
  {
    id: 'sg_014',
    category: 'platform',
    title: 'Vertical composition for TikTok',
    description: 'Optimize for 9:16 aspect ratio with focus on top half',
    reason: 'TikTok users often have captions open; text should be in top 50%',
    changes: [
      { element: 'spacing', property: 'textPosition', currentValue: 'center', suggestedValue: 'top', impact: 'medium' }
    ],
    priority: 'medium',
    confidence: 88
  },
  {
    id: 'sg_015',
    category: 'platform',
    title: 'Facebook shareability',
    description: 'Add quote marks or emoji for sharing appeal',
    reason: 'Quote-style posts see 60% higher share rate on Facebook',
    changes: [
      { element: 'headline', property: 'format', currentValue: 'standard', suggestedValue: 'quote', impact: 'low' }
    ],
    priority: 'low',
    confidence: 74
  }
];

export const MOCK_DESIGN_METRICS: DesignMetrics = {
  readabilityScore: 84,   // Based on font sizes, contrast, line height
  brandConsistency: 92,   // Color and font usage compliance
  engagementScore: 71,    // Visual hierarchy, CTA prominence, emotional appeal
  platformScore: 87       // Safe zones, aspect ratio, platform-specific guidelines
};

export function getSuggestionsByCategory(category: Suggestion['category']): Suggestion[] {
  return MOCK_SUGGESTIONS.filter(s => s.category === category);
}

export function getSuggestionsByPriority(priority: Suggestion['priority']): Suggestion[] {
  return MOCK_SUGGESTIONS.filter(s => s.priority === priority);
}

export function getTopSuggestions(limit: number = 5): Suggestion[] {
  return MOCK_SUGGESTIONS
    .sort((a, b) => {
      // Sort by priority (high first), then by confidence
      const priorityOrder = { high: 0, medium: 1, low: 2 };
      const priorityDiff = priorityOrder[a.priority] - priorityOrder[b.priority];
      if (priorityDiff !== 0) return priorityDiff;
      return b.confidence - a.confidence;
    })
    .slice(0, limit);
}

export function getSuggestionsByConfidence(minConfidence: number = 85): Suggestion[] {
  return MOCK_SUGGESTIONS.filter(s => s.confidence >= minConfidence);
}

export function applySuggestion(suggestion: Suggestion): Suggestion {
  return {
    ...suggestion,
    appliedAt: new Date().toISOString()
  };
}

export function getMetricsRating(score: number): string {
  if (score >= 90) return 'Excellent';
  if (score >= 80) return 'Very Good';
  if (score >= 70) return 'Good';
  if (score >= 60) return 'Fair';
  return 'Poor';
}

export function getMetricsColor(score: number): string {
  if (score >= 90) return '#1F9D6B'; // Green
  if (score >= 80) return '#93CACA'; // Teal
  if (score >= 70) return '#E08A18'; // Orange
  if (score >= 60) return '#E6197C'; // Pink
  return '#E23B3B'; // Red
}
