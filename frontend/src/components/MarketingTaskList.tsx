import { Icon } from './Icon';
import { Card } from './ui';
import { TaskItem } from '../lib/mockData/workspace';

interface MarketingTaskListProps {
  tasks?: TaskItem[];
  onComplete?: (id: string) => void;
}

const taskTypeIcons: Record<string, string> = {
  poster: 'images',
  approval: 'check-circle',
  schedule: 'calendar',
  review: 'bar-chart',
  upload: 'upload'
};

const priorityColors: Record<string, string> = {
  high: '#E75C5C',
  medium: '#F5A623',
  low: '#5BA3D0'
};

export function MarketingTaskList({ tasks = [], onComplete }: MarketingTaskListProps) {
  const sortedTasks = [...tasks].sort((a, b) => {
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    return priorityOrder[a.priority] - priorityOrder[b.priority];
  });

  return (
    <Card title="Today's Marketing Tasks" sub={`${sortedTasks.filter(t => !t.completed).length} pending`}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {sortedTasks.map((task) => (
          <div
            key={task.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: 12,
              borderRadius: 'var(--radius-sm)',
              background: 'var(--background-surface-hover)',
              opacity: task.completed ? 0.6 : 1,
              transition: 'opacity 200ms'
            }}
          >
            {/* Checkbox */}
            <input
              type="checkbox"
              checked={task.completed}
              onChange={() => onComplete?.(task.id)}
              style={{ width: 18, height: 18, cursor: 'pointer' }}
            />

            {/* Icon */}
            <Icon name={taskTypeIcons[task.type]} size={18} style={{ color: 'var(--text-secondary)', flex: 'none' }} />

            {/* Content */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 2, textDecoration: task.completed ? 'line-through' : 'none' }}>
                {task.title}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                Due {new Date(task.dueDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>

            {/* Priority Badge */}
            <div
              style={{
                fontSize: 9,
                fontWeight: 700,
                padding: '3px 6px',
                borderRadius: 'var(--radius-sm)',
                background: priorityColors[task.priority] + '20',
                color: priorityColors[task.priority],
                textTransform: 'uppercase',
                flex: 'none'
              }}
            >
              {task.priority}
            </div>

            {/* Quick Action */}
            {task.quickAction && (
              <button
                className="btn btn-sm"
                style={{ flex: 'none' }}
                onClick={() => onComplete?.(task.id)}
              >
                {task.quickAction.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}
