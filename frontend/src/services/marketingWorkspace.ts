/* Marketing Workspace Services — Mock services for future API integration */

import {
  TaskItem,
  Recommendation,
  CampaignSuggestion,
  ActivityItem,
  HealthScoreData,
  MOCK_TASKS,
  MOCK_RECOMMENDATIONS,
  MOCK_CAMPAIGN_SUGGESTIONS,
  MOCK_ACTIVITY,
  MOCK_HEALTH_SCORE,
  getTodaysTasks,
  getTopRecommendations,
  getRecentActivity,
  getHealthScoreLabel,
  getHealthScoreColor
} from '../lib/mockData/workspace';

/* ===== TASK SERVICE ===== */
export const MarketingTaskService = {
  async getTodaysTasks(): Promise<TaskItem[]> {
    // TODO: Replace with API call
    // return fetch('/api/marketing/tasks/today').then(r => r.json());
    return new Promise(resolve => {
      setTimeout(() => resolve(getTodaysTasks()), 300);
    });
  },

  async completeTask(id: string): Promise<void> {
    // TODO: Replace with API call
    // return fetch(`/api/marketing/tasks/${id}/complete`, { method: 'POST' });
    const task = MOCK_TASKS.find(t => t.id === id);
    if (task) task.completed = true;
    return new Promise(resolve => setTimeout(resolve, 200));
  },

  async deleteTask(id: string): Promise<void> {
    // TODO: Replace with API call
    // return fetch(`/api/marketing/tasks/${id}`, { method: 'DELETE' });
    const index = MOCK_TASKS.findIndex(t => t.id === id);
    if (index !== -1) MOCK_TASKS.splice(index, 1);
    return new Promise(resolve => setTimeout(resolve, 200));
  },

  async getPendingCount(): Promise<number> {
    // TODO: Replace with API call
    // return fetch('/api/marketing/tasks/pending-count').then(r => r.json());
    return MOCK_TASKS.filter(t => !t.completed).length;
  }
};

/* ===== RECOMMENDATION SERVICE ===== */
export const MarketingRecommendationService = {
  async getRecommendations(): Promise<Recommendation[]> {
    // TODO: Replace with API call
    // return fetch('/api/marketing/recommendations').then(r => r.json());
    return new Promise(resolve => {
      setTimeout(() => resolve(getTopRecommendations()), 400);
    });
  },

  async dismissRecommendation(id: string): Promise<void> {
    // TODO: Replace with API call
    // return fetch(`/api/marketing/recommendations/${id}/dismiss`, { method: 'POST' });
    const index = MOCK_RECOMMENDATIONS.findIndex(r => r.id === id);
    if (index !== -1) MOCK_RECOMMENDATIONS.splice(index, 1);
    return new Promise(resolve => setTimeout(resolve, 150));
  },

  async saveRecommendation(id: string): Promise<void> {
    // TODO: Replace with API call
    // return fetch(`/api/marketing/recommendations/${id}/save`, { method: 'POST' });
    return new Promise(resolve => setTimeout(resolve, 150));
  },

  async applyLater(id: string): Promise<void> {
    // TODO: Replace with API call
    // return fetch(`/api/marketing/recommendations/${id}/apply-later`, { method: 'POST' });
    return new Promise(resolve => setTimeout(resolve, 150));
  }
};

/* ===== CAMPAIGN SUGGESTION SERVICE ===== */
export const CampaignSuggestionService = {
  async getSuggestions(): Promise<CampaignSuggestion[]> {
    // TODO: Replace with API call
    // return fetch('/api/marketing/campaign-suggestions').then(r => r.json());
    return new Promise(resolve => {
      setTimeout(() => resolve(MOCK_CAMPAIGN_SUGGESTIONS), 300);
    });
  },

  async generateCampaign(id: string): Promise<{ campaignId: string }> {
    // TODO: Replace with API call
    // return fetch(`/api/marketing/campaigns/generate/${id}`, { method: 'POST' }).then(r => r.json());
    return new Promise(resolve => {
      setTimeout(() => resolve({ campaignId: `campaign-${Date.now()}` }), 500);
    });
  },

  async getSuggestionDetails(id: string): Promise<CampaignSuggestion | null> {
    // TODO: Replace with API call
    // return fetch(`/api/marketing/campaign-suggestions/${id}`).then(r => r.json());
    return MOCK_CAMPAIGN_SUGGESTIONS.find(c => c.id === id) || null;
  }
};

/* ===== PLANNER SERVICE ===== */
export const MarketingPlannerService = {
  async getUpcomingEvents(): Promise<Array<{ date: Date; title: string; type: string }>> {
    // TODO: Replace with API call
    // return fetch('/api/marketing/planner/events').then(r => r.json());
    return new Promise(resolve => {
      setTimeout(() => {
        const events = [
          { date: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000), title: 'Independence Day', type: 'holiday' },
          { date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), title: 'Campaign Deadline', type: 'deadline' },
          { date: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), title: 'Monthly Review', type: 'meeting' }
        ];
        resolve(events);
      }, 300);
    });
  },

  async getCampaignDeadlines(): Promise<Array<{ date: Date; title: string }>> {
    // TODO: Replace with API call
    // return fetch('/api/marketing/planner/deadlines').then(r => r.json());
    return new Promise(resolve => {
      setTimeout(() => {
        resolve([
          { date: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000), title: 'Independence Sale' },
          { date: new Date(Date.now() + 8 * 24 * 60 * 60 * 1000), title: 'Summer Collection Launch' }
        ]);
      }, 300);
    });
  },

  async getSuggestedPostingDates(): Promise<Date[]> {
    // TODO: Replace with API call
    // return fetch('/api/marketing/planner/posting-dates').then(r => r.json());
    return new Promise(resolve => {
      setTimeout(() => {
        const dates = [
          new Date(Date.now() + 1 * 24 * 60 * 60 * 1000),
          new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
          new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
        ];
        resolve(dates);
      }, 300);
    });
  }
};

/* ===== HEALTH SERVICE ===== */
export const MarketingHealthService = {
  async getHealthScore(): Promise<HealthScoreData> {
    // TODO: Replace with API call
    // return fetch('/api/marketing/health-score').then(r => r.json());
    return new Promise(resolve => {
      setTimeout(() => resolve(MOCK_HEALTH_SCORE), 300);
    });
  },

  async getHealthBreakdown(): Promise<HealthScoreData> {
    // TODO: Replace with API call
    // return fetch('/api/marketing/health-breakdown').then(r => r.json());
    return new Promise(resolve => {
      setTimeout(() => resolve(MOCK_HEALTH_SCORE), 300);
    });
  },

  async getHealthTrend(): Promise<Array<{ date: Date; score: number }>> {
    // TODO: Replace with API call
    // return fetch('/api/marketing/health-trend').then(r => r.json());
    return new Promise(resolve => {
      setTimeout(() => {
        const trend = [
          { date: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), score: 76 },
          { date: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000), score: 81 },
          { date: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000), score: 85 },
          { date: new Date(Date.now()), score: 89 }
        ];
        resolve(trend);
      }, 300);
    });
  }
};

/* ===== ACTIVITY SERVICE ===== */
export const MarketingActivityService = {
  async getRecentActivity(limit: number = 10): Promise<ActivityItem[]> {
    // TODO: Replace with API call
    // return fetch(`/api/marketing/activity?limit=${limit}`).then(r => r.json());
    return new Promise(resolve => {
      setTimeout(() => resolve(getRecentActivity(limit)), 300);
    });
  }
};

/* ===== BUSINESS OVERVIEW SERVICE ===== */
export const BusinessOverviewService = {
  async getMetrics(): Promise<any[]> {
    // TODO: Replace with API call
    // return fetch('/api/marketing/metrics').then(r => r.json());
    return new Promise(resolve => {
      setTimeout(() => {
        // Return metrics data
        resolve([
          { label: 'Total Campaigns', value: 12, unit: 'this month' },
          { label: 'Scheduled Posts', value: 24, unit: 'this week' },
          { label: 'Pending Tasks', value: 3, unit: 'urgent' },
          { label: 'Active Platforms', value: 6, unit: 'connected' },
          { label: 'AI Health Score', value: 89, unit: '/100' },
          { label: 'Growth This Month', value: 23, unit: '%' }
        ]);
      }, 300);
    });
  }
};
