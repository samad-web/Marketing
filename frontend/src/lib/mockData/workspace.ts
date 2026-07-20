/* Mock data for Marketing Workspace — Phase 13 */

export interface TaskItem {
  id: string;
  title: string;
  type: 'poster' | 'approval' | 'schedule' | 'review' | 'upload';
  priority: 'high' | 'medium' | 'low';
  dueDate: Date;
  completed: boolean;
  quickAction?: { label: string };
}

export interface Recommendation {
  id: string;
  title: string;
  description: string;
  weight: 'high' | 'medium' | 'low';
  icon: string;
}

export interface CampaignSuggestion {
  id: string;
  title: string;
  description: string;
  estimatedReach: number;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface ActivityItem {
  id: string;
  type: 'poster' | 'campaign' | 'scheduled' | 'quality' | 'asset' | 'batch' | 'published';
  title: string;
  timestamp: Date;
  details?: string;
}

export interface BusinessMetric {
  label: string;
  value: number;
  unit?: string;
  trend?: number;
  change?: 'up' | 'down' | 'neutral';
}

/* ===== TODAY'S MARKETING TASKS ===== */
export const MOCK_TASKS: TaskItem[] = [
  {
    id: 'task-001',
    title: 'Create Instagram Poster',
    type: 'poster',
    priority: 'high',
    dueDate: new Date(Date.now() + 2 * 60 * 60 * 1000),
    completed: false,
    quickAction: { label: 'Generate' }
  },
  {
    id: 'task-002',
    title: 'Approve Facebook Post',
    type: 'approval',
    priority: 'medium',
    dueDate: new Date(Date.now() + 4 * 60 * 60 * 1000),
    completed: false,
    quickAction: { label: 'Review' }
  },
  {
    id: 'task-003',
    title: 'Schedule WhatsApp Offer',
    type: 'schedule',
    priority: 'high',
    dueDate: new Date(Date.now() + 1 * 60 * 60 * 1000),
    completed: false,
    quickAction: { label: 'Schedule' }
  },
  {
    id: 'task-004',
    title: 'Review Campaign Performance',
    type: 'review',
    priority: 'low',
    dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
    completed: false,
    quickAction: { label: 'Analyze' }
  },
  {
    id: 'task-005',
    title: 'Upload New Product Images',
    type: 'upload',
    priority: 'medium',
    dueDate: new Date(Date.now() + 8 * 60 * 60 * 1000),
    completed: true,
    quickAction: { label: 'View' }
  }
];

/* ===== AI MARKETING RECOMMENDATIONS ===== */
export const MOCK_RECOMMENDATIONS: Recommendation[] = [
  {
    id: 'rec-001',
    title: 'Engagement dropped 18%',
    description: 'Your audience prefers educational content over promotional posts',
    weight: 'high',
    icon: 'trending-down'
  },
  {
    id: 'rec-002',
    title: 'Best posting time today',
    description: 'Your audience is most active between 7:30 PM - 9:00 PM',
    weight: 'high',
    icon: 'clock'
  },
  {
    id: 'rec-003',
    title: 'Campaign needs stronger CTA',
    description: 'Add more prominent call-to-action buttons to increase conversion',
    weight: 'medium',
    icon: 'zap'
  },
  {
    id: 'rec-004',
    title: 'Use carousel format',
    description: 'Carousel posts get 3x more engagement than single images',
    weight: 'medium',
    icon: 'layers'
  },
  {
    id: 'rec-005',
    title: 'Trending hashtags',
    description: '#Independence Day is trending +340% this week',
    weight: 'low',
    icon: 'hash'
  }
];

/* ===== CAMPAIGN SUGGESTIONS ===== */
export const MOCK_CAMPAIGN_SUGGESTIONS: CampaignSuggestion[] = [
  {
    id: 'camp-001',
    title: 'Independence Day Sale',
    description: 'Limited-time offer celebrating the holiday with patriotic themes',
    estimatedReach: 15000,
    difficulty: 'easy'
  },
  {
    id: 'camp-002',
    title: 'Summer Product Launch',
    description: 'Introduce new summer collection with lifestyle photography',
    estimatedReach: 22000,
    difficulty: 'medium'
  },
  {
    id: 'camp-003',
    title: 'Customer Testimonial Series',
    description: 'Showcase real customer stories and before/after results',
    estimatedReach: 18000,
    difficulty: 'easy'
  },
  {
    id: 'camp-004',
    title: 'Flash Sale Campaign',
    description: '24-hour limited discount with countdown urgency timer',
    estimatedReach: 28000,
    difficulty: 'medium'
  },
  {
    id: 'camp-005',
    title: 'Back To School Bundle',
    description: 'Seasonal promotion bundling related products with discount',
    estimatedReach: 19000,
    difficulty: 'hard'
  }
];

/* ===== BUSINESS OVERVIEW METRICS ===== */
export const MOCK_BUSINESS_METRICS: BusinessMetric[] = [
  {
    label: 'Total Campaigns',
    value: 12,
    unit: 'this month',
    trend: 3,
    change: 'up'
  },
  {
    label: 'Scheduled Posts',
    value: 24,
    unit: 'this week',
    trend: 6,
    change: 'up'
  },
  {
    label: 'Pending Tasks',
    value: 3,
    unit: 'urgent',
    trend: -1,
    change: 'down'
  },
  {
    label: 'Active Platforms',
    value: 6,
    unit: 'connected',
    trend: 0,
    change: 'neutral'
  },
  {
    label: 'AI Health Score',
    value: 89,
    unit: '/100',
    trend: 5,
    change: 'up'
  },
  {
    label: 'Growth This Month',
    value: 23,
    unit: '%',
    trend: 8,
    change: 'up'
  }
];

/* ===== RECENT ACTIVITY ===== */
export const MOCK_ACTIVITY: ActivityItem[] = [
  {
    id: 'act-001',
    type: 'campaign',
    title: 'Campaign "Summer Vibes" published',
    timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
    details: '15,234 people reached'
  },
  {
    id: 'act-002',
    type: 'quality',
    title: 'Quality score improved to 92%',
    timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000),
    details: 'Better contrast and CTA placement'
  },
  {
    id: 'act-003',
    type: 'poster',
    title: 'Generated 8 Instagram posters',
    timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000),
    details: 'Using AI design assistant'
  },
  {
    id: 'act-004',
    type: 'scheduled',
    title: 'Campaign scheduled for tomorrow',
    timestamp: new Date(Date.now() - 8 * 60 * 60 * 1000),
    details: 'Independence Day Sale - 8 posters'
  },
  {
    id: 'act-005',
    type: 'asset',
    title: 'Uploaded 12 brand assets',
    timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000),
    details: 'New logo variations and guidelines'
  }
];

/* ===== HEALTH SCORE BREAKDOWN ===== */
export interface HealthScoreData {
  overall: number;
  content: number;
  brand: number;
  scheduling: number;
  engagement: number;
}

export const MOCK_HEALTH_SCORE: HealthScoreData = {
  overall: 89,
  content: 92,
  brand: 85,
  scheduling: 88,
  engagement: 87
};

/* ===== HELPER FUNCTIONS ===== */

export function getTodaysTasks(): TaskItem[] {
  return MOCK_TASKS.filter(t => !t.completed);
}

export function getPendingCount(): number {
  return MOCK_TASKS.filter(t => !t.completed).length;
}

export function getHighPriorityTasks(): TaskItem[] {
  return MOCK_TASKS.filter(t => t.priority === 'high' && !t.completed);
}

export function getRecommendationsByWeight(weight: 'high' | 'medium' | 'low'): Recommendation[] {
  return MOCK_RECOMMENDATIONS.filter(r => r.weight === weight);
}

export function getTopRecommendations(limit: number = 5): Recommendation[] {
  const weightOrder = { high: 0, medium: 1, low: 2 };
  return [...MOCK_RECOMMENDATIONS]
    .sort((a, b) => weightOrder[a.weight] - weightOrder[b.weight])
    .slice(0, limit);
}

export function getCampaignSuggestionsByDifficulty(difficulty: 'easy' | 'medium' | 'hard'): CampaignSuggestion[] {
  return MOCK_CAMPAIGN_SUGGESTIONS.filter(c => c.difficulty === difficulty);
}

export function getRecentActivity(limit: number = 5): ActivityItem[] {
  return [...MOCK_ACTIVITY].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()).slice(0, limit);
}

export function getMetricValue(label: string): number | undefined {
  return MOCK_BUSINESS_METRICS.find(m => m.label === label)?.value;
}

export function getHealthScoreLabel(score: number): string {
  if (score >= 90) return 'Excellent';
  if (score >= 80) return 'Very Good';
  if (score >= 70) return 'Good';
  if (score >= 60) return 'Fair';
  return 'Needs Improvement';
}

export function getHealthScoreColor(score: number): string {
  if (score >= 90) return '#4ECB71';
  if (score >= 80) return '#5BA3D0';
  if (score >= 70) return '#D4A574';
  if (score >= 60) return '#F5A623';
  return '#E75C5C';
}
