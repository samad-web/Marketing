import React, { useEffect, useState } from 'react';
import { analyticsApi, GenerationAnalyticsData } from '../../services/analyticsApi';

interface GenerationAnalyticsProps {
  clientId: string;
}

export const GenerationAnalytics: React.FC<GenerationAnalyticsProps> = ({ clientId }) => {
  const [data, setData] = useState<GenerationAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [clientId]);

  const loadData = async () => {
    try {
      setLoading(true);
      const result = await analyticsApi.getGenerationAnalytics(clientId);
      setData(result);
    } catch (error) {
      console.error('Failed to load generation analytics', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="py-12 text-center">Loading...</div>;
  if (!data) return <div className="py-12 text-center text-red-600">Failed to load data</div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Total Generations */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Generation Stats</h3>
          <div className="space-y-4">
            <div>
              <p className="text-sm text-gray-600">Total Generations</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{data.totalGenerations}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Average Score</p>
              <p className="text-3xl font-bold text-blue-600 mt-1">{Math.round(data.avgScore * 10) / 10}</p>
            </div>
          </div>
        </div>

        {/* Generation by Type */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">By Content Type</h3>
          <div className="space-y-2">
            {data.byType && Object.entries(data.byType).map(([type, count]) => (
              <div key={type} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                <span className="text-sm font-medium text-gray-700">{type}</span>
                <span className="font-bold text-gray-900">{count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Daily Trend */}
      {data.dailyTrend && data.dailyTrend.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Daily Trend (Last 7 Days)</h3>
          <div className="space-y-2">
            {data.dailyTrend.slice(-7).map((day, idx) => (
              <div key={idx} className="flex items-center gap-4">
                <span className="text-sm text-gray-600 w-12">{day.date}</span>
                <div className="flex-1 bg-gray-200 rounded-full overflow-hidden h-8">
                  <div
                    className="bg-blue-600 h-full flex items-center justify-center text-white text-xs font-bold"
                    style={{ width: `${(day.count / Math.max(...data.dailyTrend!.map(d => d.count))) * 100}%` }}
                  >
                    {day.count > 0 ? day.count : ''}
                  </div>
                </div>
                <span className="text-sm font-bold text-gray-900 w-8">{day.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quality Distribution */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-lg font-bold text-gray-900 mb-4">Quality Distribution</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Excellent', classes: 'border-green-200 bg-green-50', range: '80-100' },
            { label: 'Good', classes: 'border-blue-200 bg-blue-50', range: '60-79' },
            { label: 'Fair', classes: 'border-yellow-200 bg-yellow-50', range: '40-59' },
            { label: 'Needs Work', classes: 'border-red-200 bg-red-50', range: '0-39' },
          ].map((bracket, idx) => (
            <div key={idx} className={`p-4 rounded-lg border ${bracket.classes}`}>
              <p className="text-xs font-medium text-gray-600 uppercase">{bracket.label}</p>
              <p className="text-2xl font-bold mt-2 text-gray-900">{bracket.range}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
