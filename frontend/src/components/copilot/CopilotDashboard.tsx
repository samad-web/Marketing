import React, { useEffect, useState } from 'react';
import { copilotApi } from '../../services/copilotApi';

interface CopilotDashboardProps {
  clientId: string;
  conversationCount: number;
}

export const CopilotDashboard: React.FC<CopilotDashboardProps> = ({ clientId, conversationCount }) => {
  const [recommendations, setRecommendations] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadMetrics();
  }, [clientId]);

  const loadMetrics = async () => {
    try {
      setLoading(true);
      const data = await copilotApi.getRecommendations(clientId);
      setRecommendations(data.recommendations);
    } catch (error) {
      console.error('Failed to load metrics', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 p-6 bg-gray-50 overflow-y-auto h-full">
      {/* KPIs */}
      <div>
        <h2 className="text-lg font-bold text-gray-900 mb-4">Dashboard</h2>
        <div className="grid grid-cols-3 gap-4">
          <div className="rounded-lg border border-gray-200 p-4 bg-gradient-to-br from-blue-50 to-blue-100">
            <div className="text-gray-600 text-sm font-medium">Conversations</div>
            <div className="text-3xl font-bold text-blue-600 mt-2">{conversationCount}</div>
            <p className="text-xs text-gray-600 mt-2">Active conversations</p>
          </div>

          <div className="rounded-lg border border-gray-200 p-4 bg-gradient-to-br from-green-50 to-green-100">
            <div className="text-gray-600 text-sm font-medium">Status</div>
            <div className="text-xl font-bold text-green-600 mt-2">✓ Ready</div>
            <p className="text-xs text-gray-600 mt-2">AI Copilot active</p>
          </div>

          <div className="rounded-lg border border-gray-200 p-4 bg-gradient-to-br from-purple-50 to-purple-100">
            <div className="text-gray-600 text-sm font-medium">Features</div>
            <div className="text-xl font-bold text-purple-600 mt-2">6</div>
            <p className="text-xs text-gray-600 mt-2">AI tools available</p>
          </div>
        </div>
      </div>

      {/* Recommendations */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-gray-900">Smart Recommendations</h3>
          <button
            onClick={loadMetrics}
            className="text-sm text-blue-600 hover:text-blue-700 font-medium"
          >
            ↻ Refresh
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="text-center">
              <div className="inline-block">
                <div className="flex gap-1 mb-3">
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                </div>
              </div>
              <p className="text-sm text-gray-600">Loading recommendations...</p>
            </div>
          </div>
        ) : recommendations.length > 0 ? (
          <div className="space-y-2">
            {recommendations.map((rec, idx) => (
              <div
                key={idx}
                className="flex items-start gap-3 p-4 bg-white border border-blue-200 rounded-lg hover:bg-blue-50 transition cursor-pointer"
              >
                <div className="flex-shrink-0 text-lg">💡</div>
                <div className="flex-1">
                  <p className="text-sm text-gray-900">{rec}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 bg-white rounded-lg border border-gray-200">
            <p className="text-gray-600 text-sm">No recommendations at this time.</p>
          </div>
        )}
      </div>
    </div>
  );
};
