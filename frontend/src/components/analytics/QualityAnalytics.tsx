import React, { useEffect, useState } from 'react';
import { analyticsApi } from '../../services/analyticsApi';

interface QualityAnalyticsProps {
  clientId: string;
}

export const QualityAnalytics: React.FC<QualityAnalyticsProps> = ({ clientId }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [clientId]);

  const loadData = async () => {
    try {
      setLoading(true);
      const result = await analyticsApi.getQualityAnalytics(clientId);
      setData(result);
    } catch (error) {
      console.error('Failed to load quality analytics', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="py-12 text-center">Loading...</div>;
  if (!data) return <div className="py-12 text-center">No data</div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Quality Score</h3>
          <p className="text-4xl font-bold text-blue-600 mb-2">{Math.round(data.avgQualityScore || 0)}%</p>
          <p className="text-sm text-gray-600">Average across all outputs</p>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Success Rate</h3>
          <p className="text-4xl font-bold text-green-600 mb-2">{Math.round((data.successRate || 0) * 100)}%</p>
          <p className="text-sm text-gray-600">Outputs meeting quality threshold</p>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Total Tracked</h3>
          <p className="text-4xl font-bold text-purple-600 mb-2">{data.totalOutputs || 0}</p>
          <p className="text-sm text-gray-600">Outputs evaluated</p>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-lg font-bold text-gray-900 mb-4">Quality by Method</h3>
        <div className="space-y-3">
          {data.byMethod && Object.entries(data.byMethod).map(([method, score]: [string, any]) => (
            <div key={method} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <span className="font-medium text-gray-700">{method}</span>
              <div className="flex items-center gap-3">
                <div className="w-32 h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full"
                    style={{ width: `${score.score}%` }}
                  ></div>
                </div>
                <span className="font-bold text-gray-900 w-12 text-right">{Math.round(score.score)}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
