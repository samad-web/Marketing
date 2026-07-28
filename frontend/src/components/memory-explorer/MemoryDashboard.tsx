/**
 * Memory Dashboard — High-level metrics and overview
 * Phase 7: AI Memory Explorer
 */
import React, { useEffect, useState } from 'react';
import { getMemoryStatistics, getMemoryGrowthTrend, MemoryStatistics, MemoryGrowthTrend } from '../../lib/memoryApi';
import { Kpi, Sparkline } from '../ui';
import { Icon } from '../Icon';

interface MemoryDashboardProps {
  clientId: string;
}

export default function MemoryDashboard({ clientId }: MemoryDashboardProps) {
  const [stats, setStats] = useState<MemoryStatistics | null>(null);
  const [growthTrend, setGrowthTrend] = useState<MemoryGrowthTrend[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, [clientId]);

  async function fetchData() {
    try {
      const [statsData, trendData] = await Promise.all([
        getMemoryStatistics(clientId),
        getMemoryGrowthTrend(clientId, 30),
      ]);
      setStats(statsData);
      setGrowthTrend(trendData);
    } catch (error) {
      console.error('Failed to fetch memory statistics', error);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-tertiary)' }}>Loading statistics...</div>;
  }

  if (!stats) {
    return <div style={{ padding: '32px', textAlign: 'center', color: 'var(--status-error)' }}>Failed to load statistics</div>;
  }

  const trendData = growthTrend.map(t => t.totalMemories);
  const lastDelta = trendData.length > 1
    ? `+${trendData[trendData.length - 1] - trendData[trendData.length - 2]}`
    : undefined;

  const confidencePercentage = Math.round(stats.averageConfidence * 100);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '32px' }}>
      <Kpi
        label="Total Memories"
        value={stats.totalMemories}
        delta={lastDelta}
        spark={trendData}
        accent="var(--brand-primary)"
      />

      <Kpi
        label="Active Memories"
        value={stats.activeMemories}
        unit={`of ${stats.totalMemories}`}
        accent="var(--status-success)"
      />

      <Kpi
        label="Avg Confidence"
        value={`${confidencePercentage}%`}
        accent={confidencePercentage >= 75 ? 'var(--status-success)' : 'var(--status-warning)'}
      />

      <Kpi
        label="Pending Review"
        value={stats.pendingMemories}
        accent={stats.pendingMemories > 0 ? 'var(--status-warning)' : 'var(--text-tertiary)'}
      />

      <Kpi
        label="Approved"
        value={stats.approvedMemories}
        accent="var(--status-success)"
      />

      <Kpi
        label="Last Learning"
        value={stats.lastLearningDate ? formatDistanceToNow(stats.lastLearningDate) : 'Never'}
        accent="var(--text-secondary)"
      />

      {/* Confidence Distribution */}
      <div className="card" style={{ padding: '18px', gridColumn: 'span 2', minWidth: 0 }}>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--text-tertiary)', fontWeight: 600, marginBottom: '12px' }}>
          Confidence Distribution
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end', height: '60px' }}>
          <ConfidenceBucket label="Very High" count={stats.confidenceDistribution.veryHigh} color="var(--status-success)" />
          <ConfidenceBucket label="High" count={stats.confidenceDistribution.high} color="#10b981" />
          <ConfidenceBucket label="Medium" count={stats.confidenceDistribution.medium} color="var(--status-warning)" />
          <ConfidenceBucket label="Low" count={stats.confidenceDistribution.low} color="#f97316" />
          <ConfidenceBucket label="Very Low" count={stats.confidenceDistribution.veryLow} color="var(--status-error)" />
        </div>
      </div>

      {/* Memory Type Distribution */}
      <div className="card" style={{ padding: '18px', gridColumn: 'span 2', minWidth: 0 }}>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--text-tertiary)', fontWeight: 600, marginBottom: '12px' }}>
          Memory Distribution by Type
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {Object.entries(stats.memoryDistribution)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([type, count]) => (
              <div key={type} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                <span style={{ color: 'var(--text-secondary)', textTransform: 'capitalize' }}>{type}</span>
                <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{count}</span>
              </div>
            ))}
        </div>
      </div>

      {/* Top Memories */}
      {stats.topMemories.length > 0 && (
        <div className="card" style={{ padding: '18px', gridColumn: 'span 2', minWidth: 0 }}>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--text-tertiary)', fontWeight: 600, marginBottom: '12px' }}>
            Top Used Memories
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {stats.topMemories.slice(0, 3).map((mem, i) => (
              <div key={mem.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px', paddingBottom: '8px', borderBottom: i < 2 ? '1px solid var(--border-default)' : 'none' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ color: 'var(--text-primary)', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis' }}>{mem.value}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>Used {mem.usageCount} times</div>
                </div>
                <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginLeft: '8px', fontSize: '12px' }}>
                  {Math.round(mem.confidenceScore * 100)}%
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ConfidenceBucket({ label, count, color }: { label: string; count: number; color: string }) {
  const maxHeight = 60;
  const height = Math.max(count > 0 ? 8 : 0, (count / 10) * maxHeight); // Scale to max 10 for visualization

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', minWidth: 0 }}>
      <div style={{ width: '100%', height: maxHeight, background: 'var(--background-secondary-subtle)', borderRadius: '4px', position: 'relative', display: 'flex', alignItems: 'flex-end' }}>
        <div style={{ width: '100%', height: `${Math.max(height, 2)}px`, background: color, borderRadius: '2px' }} />
      </div>
      <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'center' }}>{count}</div>
      <div style={{ fontSize: '10px', color: 'var(--text-tertiary)', textAlign: 'center', textTransform: 'capitalize' }}>{label}</div>
    </div>
  );
}

function formatDistanceToNow(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();
  const seconds = Math.floor((now.getTime() - d.getTime()) / 1000);

  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
