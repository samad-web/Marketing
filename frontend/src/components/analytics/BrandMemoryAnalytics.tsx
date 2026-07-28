import React, { useEffect, useState } from 'react';
import { analyticsApi } from '../../services/analyticsApi';

interface BrandMemoryAnalyticsProps {
  clientId: string;
}

export const BrandMemoryAnalytics: React.FC<BrandMemoryAnalyticsProps> = ({ clientId }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [clientId]);

  const loadData = async () => {
    try {
      setLoading(true);
      const result = await analyticsApi.getBrandMemoryAnalytics(clientId);
      setData(result);
    } catch (error) {
      console.error('Failed to load memory analytics', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="py-12 text-center">Loading...</div>;
  if (!data) return <div className="py-12 text-center">No data</div>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Memory Growth</h3>
          <div className="space-y-4">
            <div>
              <p className="text-sm text-gray-600">Total Memories</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{data.totalMemories || 0}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Average Confidence</p>
              <p className="text-3xl font-bold text-green-600 mt-1">{Math.round((data.avgConfidence || 0) * 100)}%</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Confidence Distribution</h3>
          <div className="space-y-2">
            {[
              { label: 'High (80%+)', color: 'green', count: data.highConfidence || 0 },
              { label: 'Medium (50-79%)', color: 'yellow', count: data.mediumConfidence || 0 },
              { label: 'Low (<50%)', color: 'red', count: data.lowConfidence || 0 },
            ].map((bracket, idx) => (
              <div key={idx} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                <span className="text-sm font-medium text-gray-700">{bracket.label}</span>
                <span className="font-bold text-gray-900">{bracket.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-lg font-bold text-gray-900 mb-4">Memory Insights</h3>
        <ul className="space-y-2 text-sm text-gray-700">
          <li>✓ {data.totalMemories || 0} learned memories in system</li>
          <li>✓ {Math.round((data.avgConfidence || 0) * 100)}% average confidence score</li>
          <li>✓ Memory system is {data.totalMemories >= 10 ? 'mature' : 'developing'}</li>
        </ul>
      </div>
    </div>
  );
};
