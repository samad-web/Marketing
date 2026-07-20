import { Icon } from './Icon';
import { Card } from './ui';
import { Recommendation } from '../lib/mockData/workspace';

interface RecommendationCardProps {
  recommendations?: Recommendation[];
  onDismiss?: (id: string) => void;
  onSave?: (id: string) => void;
}

const weightColors: Record<string, string> = {
  high: '#E75C5C',
  medium: '#F5A623',
  low: '#5BA3D0'
};

export function RecommendationCard({ recommendations = [], onDismiss, onSave }: RecommendationCardProps) {
  return (
    <Card title="AI Marketing Recommendations" sub="Insights to improve your campaigns">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
        {recommendations.map((rec) => (
          <div
            key={rec.id}
            style={{
              padding: 14,
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-subtle)',
              background: 'var(--background-surface-hover)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10
            }}
          >
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <Icon
                name={rec.icon}
                size={18}
                className="icon-ai"
                style={{ flex: 'none', marginTop: 2 }}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 2 }}>
                  {rec.title}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                  {rec.description}
                </div>
              </div>
            </div>

            {/* Weight Badge */}
            <div>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 11,
                  fontWeight: 600,
                  padding: '4px 8px',
                  borderRadius: 'var(--radius-sm)',
                  background: weightColors[rec.weight] + '20',
                  color: weightColors[rec.weight],
                  textTransform: 'uppercase'
                }}
              >
                <Icon name={rec.weight === 'high' ? 'alert' : rec.weight === 'medium' ? 'info' : 'help-circle'} size={12} />
                {rec.weight} Impact
              </span>
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', gap: 6, marginTop: 'auto' }}>
              <button className="btn btn-sm btn-ghost" onClick={() => onSave?.(rec.id)} style={{ flex: 1 }}>
                <Icon name="bookmark" size={12} />
                Save
              </button>
              <button className="btn btn-sm btn-ghost" onClick={() => onDismiss?.(rec.id)} style={{ flex: 1 }}>
                <Icon name="x" size={12} />
                Dismiss
              </button>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
