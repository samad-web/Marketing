/* ===== Marketing Workspace — AI-powered command center (Phase 13) ===== */
import { useEffect, useState } from 'react';
import { Page } from '../components/ui';
import { PageHeader, Breadcrumb } from '../components/Navigation';
import { EmptyState } from '../components/EmptyState';
import { useApp } from '../lib/appContext';

import { MarketingHero } from '../components/MarketingHero';
import { BusinessOverview } from '../components/BusinessOverview';
import { MarketingTaskList } from '../components/MarketingTaskList';
import { RecommendationCard } from '../components/RecommendationCard';
import { MarketingChat } from '../components/MarketingChat';
import { CampaignSuggestionCard } from '../components/CampaignSuggestionCard';
import { PlannerWidget } from '../components/PlannerWidget';
import { QuickActions } from '../components/QuickActions';
import { RecentActivity } from '../components/RecentActivity';
import { HealthScore } from '../components/HealthScore';

import {
  MarketingTaskService,
  MarketingRecommendationService,
  CampaignSuggestionService,
  MarketingHealthService,
  MarketingActivityService,
  BusinessOverviewService
} from '../services/marketingWorkspace';

import {
  MOCK_TASKS,
  MOCK_RECOMMENDATIONS,
  MOCK_CAMPAIGN_SUGGESTIONS,
  MOCK_ACTIVITY,
  MOCK_BUSINESS_METRICS,
  type TaskItem,
  type Recommendation,
  type CampaignSuggestion,
  type ActivityItem,
  type BusinessMetric,
  type HealthScoreData
} from '../lib/mockData/workspace';

export default function MarketingWorkspaceView() {
  const { client } = useApp();
  const [tasks, setTasks] = useState<TaskItem[]>(MOCK_TASKS);
  const [recommendations, setRecommendations] = useState<Recommendation[]>(MOCK_RECOMMENDATIONS);
  const [campaigns, setCampaigns] = useState<CampaignSuggestion[]>(MOCK_CAMPAIGN_SUGGESTIONS);
  const [activities, setActivities] = useState<ActivityItem[]>(MOCK_ACTIVITY);
  const [metrics, setMetrics] = useState<BusinessMetric[]>(MOCK_BUSINESS_METRICS);
  const [healthScore, setHealthScore] = useState<HealthScoreData | null>(null);
  const [loading, setLoading] = useState(true);

  // Load data
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const [tasksData, recsData, healthData, activityData, metricsData] = await Promise.all([
          MarketingTaskService.getTodaysTasks(),
          MarketingRecommendationService.getRecommendations(),
          MarketingHealthService.getHealthScore(),
          MarketingActivityService.getRecentActivity(5),
          BusinessOverviewService.getMetrics()
        ]);

        setTasks(tasksData);
        setRecommendations(recsData);
        setHealthScore(healthData);
        setActivities(activityData);
        setMetrics(metricsData as BusinessMetric[]);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  if (!client) {
    return (
      <Page>
        <EmptyState
          icon="briefcase"
          title="Select a client"
          description="Choose a client from the dashboard to access your Marketing Workspace."
        />
      </Page>
    );
  }

  const handleCompleteTask = async (id: string) => {
    await MarketingTaskService.completeTask(id);
    setTasks(tasks.map(t => t.id === id ? { ...t, completed: !t.completed } : t));
  };

  const handleDismissRec = async (id: string) => {
    await MarketingRecommendationService.dismissRecommendation(id);
    setRecommendations(recommendations.filter(r => r.id !== id));
  };

  const handleSaveRec = async (id: string) => {
    await MarketingRecommendationService.saveRecommendation(id);
  };

  const handleGenerateCampaign = async (id: string) => {
    const result = await CampaignSuggestionService.generateCampaign(id);
    // Add to activities
    setActivities([
      {
        id: `activity-${Date.now()}`,
        type: 'campaign',
        title: `Campaign generated from suggestion`,
        timestamp: new Date(),
        details: result.campaignId
      },
      ...activities
    ]);
  };

  return (
    <Page>
      <Breadcrumb />
      <PageHeader
        title="Marketing Workspace"
        description="AI-powered campaign strategy, content management, and performance insights"
      />

      {loading ? (
        <div style={{ textAlign: 'center', padding: 40 }}>Loading...</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
          {/* 1. Hero Section */}
          <MarketingHero
            businessName={client.name}
            currentGoal="Increase Customer Engagement"
            campaignProgress={68}
            todayPriority="Launch Independence Day Campaign"
          />

          {/* 2. Business Snapshot */}
          <BusinessOverview metrics={metrics} />

          {/* 3. Today's Tasks */}
          <MarketingTaskList tasks={tasks} onComplete={handleCompleteTask} />

          {/* 4. AI Recommendations */}
          <RecommendationCard
            recommendations={recommendations}
            onDismiss={handleDismissRec}
            onSave={handleSaveRec}
          />

          {/* 5 & 6. Chat + Planner (side by side) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: 'var(--gap)' }}>
            <MarketingChat />
            <PlannerWidget />
          </div>

          {/* 7. Campaign Suggestions */}
          <CampaignSuggestionCard suggestions={campaigns} onGenerate={handleGenerateCampaign} />

          {/* 8. Quick Actions */}
          <QuickActions />

          {/* 9 & 10. Activity + Health Score (side by side) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 'var(--gap)' }}>
            <RecentActivity activities={activities} />
            {healthScore && <HealthScore data={healthScore} />}
          </div>
        </div>
      )}
    </Page>
  );
}
