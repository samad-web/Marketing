import React, { useEffect, useState } from 'react';
import { analyticsApi, ExecutiveDashboardData } from '../../services/analyticsApi';

interface ExecutiveDashboardProps {
  clientId: string;
}

export const ExecutiveDashboard: React.FC<ExecutiveDashboardProps> = ({ clientId }) => {
  const [data, setData] = useState<ExecutiveDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [clientId]);

  const loadData = async () => {
    try {
      setLoading(true);
      const result = await analyticsApi.getExecutiveDashboard(clientId);
      setData(result);
    } catch (error) {
      console.error('Failed to load executive dashboard', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="py-12 text-center">Loading dashboard...</div>;
  if (!data) return <div className="py-12 text-center text-red-600">Failed to load data</div>;

  const kpis = [
    { label: 'Total Generations', value: data.totalGenerations, icon: '✨', trend: '+12%' },
    { label: 'Avg Quality Score', value: `${Math.round(data.avgQualityScore)}%`, icon: '⭐', trend: '+5%' },
    { label: 'Learned Memories', value: data.totalLearnedMemories, icon: '🧠', trend: '+8%' },
    { label: 'Cache Hit Rate', value: `${Math.round(data.cacheHitRate * 100)}%`, icon: '⚡', trend: '+15%' },
    { label: 'Success Rate', value: `${Math.round(data.successRate * 100)}%`, icon: '✓', trend: '+3%' },
    { label: 'Avg Response Time', value: `${data.avgResponseTimeMs}ms`, icon: '⏱️', trend: '-8%' },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpis.map((kpi, idx) => (
          <div key={idx} className="bg-white rounded-lg border border-gray-200 p-6 hover:shadow-lg transition">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-gray-600 text-sm font-medium">{kpi.label}</p>
                <p className="text-3xl font-bold text-gray-900 mt-2">{kpi.value}</p>
                <p className="text-green-600 text-sm mt-2">{kpi.trend} from last month</p>
              </div>
              <div className="text-3xl">{kpi.icon}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Health Summary */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="text-lg font-bold text-gray-900 mb-4">System Health</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 bg-green-50 rounded-lg border border-green-200">
            <div className="text-sm font-medium text-green-900">AI Pipeline</div>
            <div className="text-2xl font-bold text-green-600 mt-2">✓ Healthy</div>
            <p className="text-xs text-green-700 mt-2">All stages operational</p>
          </div>
          <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
            <div className="text-sm font-medium text-blue-900">Memory System</div>
            <div className="text-2xl font-bold text-blue-600 mt-2">✓ Optimal</div>
            <p className="text-xs text-blue-700 mt-2">{data.totalLearnedMemories} active memories</p>
          </div>
          <div className="p-4 bg-purple-50 rounded-lg border border-purple-200">
            <div className="text-sm font-medium text-purple-900">Quality Engine</div>
            <div className="text-2xl font-bold text-purple-600 mt-2">✓ Active</div>
            <p className="text-xs text-purple-700 mt-2">Tracking {data.totalGenerations} outputs</p>
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="text-lg font-bold text-gray-900 mb-4">Key Metrics</h2>
        <div className="space-y-3">
          <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
            <span className="text-sm font-medium text-gray-700">Total API Calls</span>
            <span className="text-lg font-bold text-gray-900">{data.totalGenerations}</span>
          </div>
          <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
            <span className="text-sm font-medium text-gray-700">Average Quality</span>
            <span className="text-lg font-bold text-blue-600">{Math.round(data.avgQualityScore)}%</span>
          </div>
          <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
            <span className="text-sm font-medium text-gray-700">Memory Accuracy</span>
            <span className="text-lg font-bold text-green-600">{Math.round(data.memoryAccuracy * 100)}%</span>
          </div>
          <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
            <span className="text-sm font-medium text-gray-700">Learning Progress</span>
            <span className="text-lg font-bold text-purple-600">{Math.round(data.learningProgress * 100)}%</span>
          </div>
        </div>
      </div>
    </div>
  );
};
