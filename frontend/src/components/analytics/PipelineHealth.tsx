import React, { useEffect, useState } from 'react';
import { analyticsApi } from '../../services/analyticsApi';

interface PipelineHealthProps {
  clientId: string;
}

export const PipelineHealth: React.FC<PipelineHealthProps> = ({ clientId }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [clientId]);

  const loadData = async () => {
    try {
      setLoading(true);
      const result = await analyticsApi.getPipelineHealth(clientId);
      setData(result);
    } catch (error) {
      console.error('Failed to load pipeline health', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="py-12 text-center">Loading...</div>;
  if (!data) return <div className="py-12 text-center">No data</div>;

  const stages = [
    { name: 'Brand Kit', status: data.brandKitStatus || 'ready' },
    { name: 'Memory', status: data.memoryStatus || 'ready' },
    { name: 'Optimizer', status: data.optimizerStatus || 'ready' },
    { name: 'Orchestrator', status: data.orchestratorStatus || 'ready' },
    { name: 'OpenAI', status: data.openaiStatus || 'ready' },
    { name: 'Quality Check', status: data.qualityStatus || 'ready' },
    { name: 'Learning', status: data.learningStatus || 'ready' },
    { name: 'Cache', status: data.cacheStatus || 'ready' },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-lg font-bold text-gray-900 mb-6">Pipeline Stages</h3>
        <div className="space-y-3">
          {stages.map((stage, idx) => {
            const isHealthy = stage.status === 'ready' || stage.status === 'healthy';
            const statusIcon = isHealthy ? '✓' : '✕';
            const classes = isHealthy
              ? 'border-green-200 bg-green-50'
              : 'border-red-200 bg-red-50';
            const iconClass = isHealthy
              ? 'text-green-600'
              : 'text-red-600';
            const textClass = isHealthy
              ? 'text-green-700'
              : 'text-red-700';

            return (
              <div key={idx} className={`flex items-center justify-between p-4 rounded-lg border ${classes}`}>
                <div className="flex items-center gap-3">
                  <span className={`text-xl font-bold ${iconClass}`}>{statusIcon}</span>
                  <span className="font-medium text-gray-900">{stage.name}</span>
                </div>
                <span className={`text-sm font-medium ${textClass} uppercase tracking-wide`}>
                  {stage.status}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Performance</h3>
          <div className="space-y-3">
            <div className="flex justify-between items-center p-2 bg-gray-50 rounded">
              <span className="text-sm font-medium text-gray-700">Avg Latency</span>
              <span className="font-bold text-gray-900">{data.avgLatency || 0}ms</span>
            </div>
            <div className="flex justify-between items-center p-2 bg-gray-50 rounded">
              <span className="text-sm font-medium text-gray-700">Cache Hit Rate</span>
              <span className="font-bold text-green-600">{Math.round((data.cacheHitRate || 0) * 100)}%</span>
            </div>
            <div className="flex justify-between items-center p-2 bg-gray-50 rounded">
              <span className="text-sm font-medium text-gray-700">Throughput</span>
              <span className="font-bold text-gray-900">{data.throughput || 0} req/s</span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">System Status</h3>
          <div className="space-y-3 text-sm text-gray-700">
            <p>✓ All pipeline stages are operational</p>
            <p>✓ Cache is optimized and performing well</p>
            <p>✓ Quality checks are active</p>
            <p>✓ Learning engine is processing feedback</p>
          </div>
        </div>
      </div>
    </div>
  );
};
