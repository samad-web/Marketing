import { Icon } from './Icon';
import { Card } from './ui';
import { BusinessMetric } from '../lib/mockData/workspace';

interface BusinessOverviewProps {
  metrics?: BusinessMetric[];
}

export function BusinessOverview({ metrics = [] }: BusinessOverviewProps) {
  const getTrendIcon = (change?: 'up' | 'down' | 'neutral') => {
    switch (change) {
      case 'up': return 'trending-up';
      case 'down': return 'trending-down';
      default: return 'minus';
    }
  };

  const getTrendColor = (change?: 'up' | 'down' | 'neutral') => {
    switch (change) {
      case 'up': return '#4ECB71';
      case 'down': return '#E75C5C';
      default: return 'var(--text-tertiary)';
    }
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--gap)' }}>
      {metrics.map((metric) => (
        <Card key={metric.label} style={{ padding: 16 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>
              {metric.label}
            </div>
            {metric.trend !== undefined && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 600, color: getTrendColor(metric.change) }}>
                <Icon name={getTrendIcon(metric.change)} size={14} />
                {metric.trend > 0 ? '+' : ''}{metric.trend}
              </div>
            )}
          </div>
          <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>
            {metric.value}
          </div>
          {metric.unit && (
            <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
              {metric.unit}
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}
