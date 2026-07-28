const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3000/api';

export interface ExecutiveDashboardData {
  totalGenerations: number;
  avgQualityScore: number;
  totalLearnedMemories: number;
  cacheHitRate: number;
  successRate: number;
  avgResponseTimeMs: number;
  memoryAccuracy: number;
  learningProgress: number;
}

export interface GenerationAnalyticsData {
  totalGenerations: number;
  avgScore: number;
  byType?: Record<string, number>;
  dailyTrend?: Array<{ date: string; count: number }>;
}

export const analyticsApi = {
  async getExecutiveDashboard(clientId: string): Promise<ExecutiveDashboardData> {
    const response = await fetch(`${API_BASE}/analytics/${clientId}/executive`);
    if (!response.ok) throw new Error('Failed to fetch executive dashboard');
    return response.json();
  },

  async getGenerationAnalytics(clientId: string): Promise<GenerationAnalyticsData> {
    const response = await fetch(`${API_BASE}/analytics/${clientId}/generation`);
    if (!response.ok) throw new Error('Failed to fetch generation analytics');
    return response.json();
  },

  async getBrandMemoryAnalytics(clientId: string) {
    const response = await fetch(`${API_BASE}/analytics/${clientId}/memory`);
    if (!response.ok) throw new Error('Failed to fetch memory analytics');
    return response.json();
  },

  async getQualityAnalytics(clientId: string) {
    const response = await fetch(`${API_BASE}/analytics/${clientId}/quality`);
    if (!response.ok) throw new Error('Failed to fetch quality analytics');
    return response.json();
  },

  async getPipelineHealth(clientId: string) {
    const response = await fetch(`${API_BASE}/analytics/${clientId}/pipeline`);
    if (!response.ok) throw new Error('Failed to fetch pipeline health');
    return response.json();
  },

  async getRecommendations(clientId: string) {
    const response = await fetch(`${API_BASE}/analytics/${clientId}/recommendations`);
    if (!response.ok) throw new Error('Failed to fetch recommendations');
    return response.json();
  },
};
