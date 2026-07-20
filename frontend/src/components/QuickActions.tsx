import { Icon } from './Icon';
import { Card } from './ui';

interface QuickAction {
  label: string;
  icon: string;
  onClick?: () => void;
}

const defaultActions: QuickAction[] = [
  { label: 'Generate Poster', icon: 'sparkles' },
  { label: 'Create Campaign', icon: 'zap' },
  { label: 'Upload Assets', icon: 'upload' },
  { label: 'Schedule Content', icon: 'calendar' },
  { label: 'View Analytics', icon: 'bar-chart' },
  { label: 'Brand Kit', icon: 'palette' }
];

interface QuickActionsProps {
  actions?: QuickAction[];
}

export function QuickActions({ actions = defaultActions }: QuickActionsProps) {
  return (
    <Card title="Quick Actions" sub="Common marketing tasks">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
        {actions.map((action, i) => (
          <button
            key={i}
            className="btn btn-secondary"
            onClick={action.onClick}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '14px 12px', height: 'auto' }}
          >
            <Icon name={action.icon} size={20} />
            <span style={{ fontSize: 12, fontWeight: 600, textAlign: 'center' }}>
              {action.label}
            </span>
          </button>
        ))}
      </div>
    </Card>
  );
}
