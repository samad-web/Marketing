import React, { useEffect, useState } from 'react';
import { analyticsApi } from '../../services/analyticsApi';

interface RecommendationsPanelProps {
  clientId: string;
}

export const RecommendationsPanel: React.FC<RecommendationsPanelProps> = ({ clientId }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [clientId]);

  const loadData = async () => {
    try {
      setLoading(true);
      const result = await analyticsApi.getRecommendations(clientId);
      setData(result);
    } catch (error) {
      console.error('Failed to load recommendations', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="py-12 text-center">Loading...</div>;
  if (!data) return <div className="py-12 text-center">No data</div>;

  const recommendations = data.recommendations || [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-2">Priority Recommendations</h3>
          <p className="text-3xl font-bold text-red-600">{recommendations.filter((r: any) => r.priority === 'high').length}</p>
          <p className="text-sm text-gray-600 mt-2">Requires attention</p>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-2">Medium Priority</h3>
          <p className="text-3xl font-bold text-yellow-600">{recommendations.filter((r: any) => r.priority === 'medium').length}</p>
          <p className="text-sm text-gray-600 mt-2">Worth considering</p>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-2">Opportunities</h3>
          <p className="text-3xl font-bold text-green-600">{recommendations.filter((r: any) => r.priority === 'low').length}</p>
          <p className="text-sm text-gray-600 mt-2">Optimization ideas</p>
        </div>
      </div>

      {recommendations.length > 0 ? (
        <div className="space-y-4">
          {recommendations.map((rec: any, idx: number) => {
            const priorityConfig = {
              high: { classes: 'border-red-200', emoji: '⚠️', bgClass: 'bg-red-100 text-red-700' },
              medium: { classes: 'border-yellow-200', emoji: '⚡', bgClass: 'bg-yellow-100 text-yellow-700' },
              low: { classes: 'border-green-200', emoji: '💡', bgClass: 'bg-green-100 text-green-700' },
            };
            const config = priorityConfig[rec.priority as keyof typeof priorityConfig] || { classes: 'border-blue-200', emoji: 'ℹ️', bgClass: 'bg-blue-100 text-blue-700' };

            return (
              <div key={idx} className={`bg-white rounded-lg border ${config.classes} p-6`}>
                <div className="flex items-start gap-4">
                  <div className="text-2xl">{config.emoji}</div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-bold text-gray-900">{rec.title}</h4>
                      <span className={`text-xs font-semibold uppercase px-2 py-1 rounded ${config.bgClass}`}>
                        {rec.priority}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 mb-3">{rec.description}</p>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-500">{rec.category}</span>
                      <button className="text-sm font-medium text-blue-600 hover:text-blue-700">
                        Learn more →
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
          <p className="text-lg font-semibold text-gray-900 mb-2">✓ Everything is optimized!</p>
          <p className="text-gray-600">No recommendations at this time. Your system is performing well.</p>
        </div>
      )}
    </div>
  );
};
