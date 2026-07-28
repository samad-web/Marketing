import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { analyticsApi } from '../../services/analyticsApi';
import {
  ExecutiveDashboard,
  GenerationAnalytics,
  BrandMemoryAnalytics,
  QualityAnalytics,
  RecommendationsPanel,
  PipelineHealth,
} from './index';

type TabType = 'executive' | 'generation' | 'memory' | 'quality' | 'pipeline' | 'recommendations';

export const AnalyticsDashboard: React.FC = () => {
  const { id: clientId } = useParams<{ id: string }>();
  const [activeTab, setActiveTab] = useState<TabType>('executive');
  const [dateRange, setDateRange] = useState({ start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), end: new Date() });
  const [loading, setLoading] = useState(false);

  if (!clientId) {
    return <div className="p-6 text-center text-red-600">Client ID is required</div>;
  }

  const tabs: { id: TabType; label: string; icon: string }[] = [
    { id: 'executive', label: 'Executive', icon: '📊' },
    { id: 'generation', label: 'Generation', icon: '✨' },
    { id: 'memory', label: 'Memory', icon: '🧠' },
    { id: 'quality', label: 'Quality', icon: '⭐' },
    { id: 'pipeline', label: 'Pipeline', icon: '⚙️' },
    { id: 'recommendations', label: 'Recommendations', icon: '💡' },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 p-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-4">Analytics Dashboard</h1>

        {/* Date Range Picker */}
        <div className="flex gap-4 items-center">
          <label className="text-sm font-medium text-gray-600">Date Range:</label>
          <input
            type="date"
            value={dateRange.start.toISOString().split('T')[0]}
            onChange={e => setDateRange(prev => ({ ...prev, start: new Date(e.target.value) }))}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <span className="text-gray-400">to</span>
          <input
            type="date"
            value={dateRange.end.toISOString().split('T')[0]}
            onChange={e => setDateRange(prev => ({ ...prev, end: new Date(e.target.value) }))}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto flex overflow-x-auto px-6">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-4 font-medium border-b-2 transition whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-600 hover:text-gray-900'
              }`}
            >
              {tab.icon} {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto p-6">
        {loading && <div className="text-center py-12">Loading...</div>}

        {activeTab === 'executive' && <ExecutiveDashboard clientId={clientId} />}
        {activeTab === 'generation' && <GenerationAnalytics clientId={clientId} />}
        {activeTab === 'memory' && <BrandMemoryAnalytics clientId={clientId} />}
        {activeTab === 'quality' && <QualityAnalytics clientId={clientId} />}
        {activeTab === 'pipeline' && <PipelineHealth clientId={clientId} />}
        {activeTab === 'recommendations' && <RecommendationsPanel clientId={clientId} />}
      </div>
    </div>
  );
};

export default AnalyticsDashboard;
