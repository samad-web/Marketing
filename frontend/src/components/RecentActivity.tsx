import { Icon } from './Icon';
import { Card } from './ui';
import { ActivityItem } from '../lib/mockData/workspace';

interface RecentActivityProps {
  activities?: ActivityItem[];
}

const activityIcons: Record<string, string> = {
  poster: 'images',
  campaign: 'briefcase',
  scheduled: 'calendar',
  quality: 'check-circle',
  asset: 'upload',
  batch: 'layers',
  published: 'send'
};

const activityColors: Record<string, string> = {
  poster: '#5BA3D0',
  campaign: '#D4A574',
  scheduled: '#93CACA',
  quality: '#4ECB71',
  asset: '#F5A623',
  batch: '#6D8FA3',
  published: '#D4A574'
};

export function RecentActivity({ activities = [] }: RecentActivityProps) {
  const formatTime = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

    if (hours > 24) {
      return `${Math.floor(hours / 24)}d ago`;
    }
    if (hours > 0) {
      return `${hours}h ago`;
    }
    if (minutes > 0) {
      return `${minutes}m ago`;
    }
    return 'just now';
  };

  return (
    <Card title="Recent Activity" sub="Your marketing actions">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {activities.map((activity, i) => (
          <div key={activity.id} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            {/* Timeline dot */}
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: '50%',
                background: `${activityColors[activity.type]}20`,
                color: activityColors[activity.type],
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flex: 'none'
              }}
            >
              <Icon name={activityIcons[activity.type]} size={16} />
            </div>

            {/* Content */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 2 }}>
                {activity.title}
              </div>
              {activity.details && (
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>
                  {activity.details}
                </div>
              )}
              <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                {formatTime(activity.timestamp)}
              </div>
            </div>

            {/* Divider */}
            {i < activities.length - 1 && (
              <div
                style={{
                  position: 'absolute',
                  left: 47,
                  top: '100%',
                  width: 1,
                  height: 12,
                  background: 'var(--border-subtle)'
                }}
              />
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}
