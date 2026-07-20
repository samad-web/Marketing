import { Icon } from './Icon';
import { Card } from './ui';
import { HealthScoreData, getHealthScoreLabel, getHealthScoreColor } from '../lib/mockData/workspace';

interface HealthScoreProps {
  data?: HealthScoreData;
}

export function HealthScore({ data }: HealthScoreProps) {
  if (!data) return null;

  const label = getHealthScoreLabel(data.overall);
  const color = getHealthScoreColor(data.overall);

  return (
    <Card title="Marketing Health Score" sub="AI evaluation of your marketing system">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* Overall Score */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 'none' }}>
            <div
              style={{
                width: 100,
                height: 100,
                borderRadius: '50%',
                background: `${color}20`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'column'
              }}
            >
              <div style={{ fontSize: 36, fontWeight: 700, color }}>
                {data.overall}
              </div>
              <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', marginTop: 4 }}>
                /100
              </div>
            </div>
          </div>

          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>
              {label}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Your marketing system is performing well. Focus on engagement optimization to reach excellence.
            </div>
          </div>
        </div>

        {/* Breakdown */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
          {[
            { label: 'Content Quality', value: data.content },
            { label: 'Brand Consistency', value: data.brand },
            { label: 'Scheduling', value: data.scheduling },
            { label: 'Engagement', value: data.engagement }
          ].map((metric) => (
            <div key={metric.label}>
              <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', marginBottom: 6 }}>
                {metric.label}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ flex: 1, height: 4, background: 'var(--background-surface-hover)', borderRadius: 2, overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${metric.value}%`,
                      height: '100%',
                      background: getHealthScoreColor(metric.value),
                      borderRadius: 2
                    }}
                  />
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', flex: 'none' }}>
                  {metric.value}%
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
