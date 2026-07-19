import { Icon } from './Icon';
import { useNotifications, type Notification } from '../lib/notificationContext';

export function NotificationItem({ notification }: { notification: Notification }) {
  const { markAsRead, deleteNotification } = useNotifications();

  const getCategoryStyle = (category: string) => {
    switch (category) {
      case 'success':
        return { icon: 'check-circle', color: 'var(--status-success)', bg: 'color-mix(in oklab, var(--status-success) 10%, transparent)' };
      case 'error':
        return { icon: 'alert-circle', color: 'var(--status-error)', bg: 'color-mix(in oklab, var(--status-error) 10%, transparent)' };
      case 'warning':
        return { icon: 'alert-triangle', color: 'var(--status-warning)', bg: 'color-mix(in oklab, var(--status-warning) 10%, transparent)' };
      case 'info':
        return { icon: 'info', color: 'var(--status-info)', bg: 'color-mix(in oklab, var(--status-info) 10%, transparent)' };
      case 'ai':
        return { icon: 'sparkles', color: 'var(--brand-primary)', bg: 'color-mix(in oklab, var(--brand-primary) 10%, transparent)' };
      case 'schedule':
        return { icon: 'calendar', color: '#6B2BF2', bg: 'color-mix(in oklab, #6B2BF2 10%, transparent)' };
      case 'campaign':
        return { icon: 'target', color: '#D9480F', bg: 'color-mix(in oklab, #D9480F 10%, transparent)' };
      case 'system':
        return { icon: 'zap', color: '#1D4ED8', bg: 'color-mix(in oklab, #1D4ED8 10%, transparent)' };
      default:
        return { icon: 'bell', color: 'var(--text-secondary)', bg: 'var(--background-secondary)' };
    }
  };

  const style = getCategoryStyle(notification.category);
  const formatTime = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString();
  };

  return (
    <div
      onClick={() => !notification.read && markAsRead(notification.id)}
      style={{
        display: 'flex',
        gap: 12,
        padding: 12,
        borderBottom: '1px solid var(--border-subtle)',
        background: notification.read ? 'transparent' : 'color-mix(in oklab, var(--brand-primary) 4%, transparent)',
        cursor: 'pointer',
        transition: 'background 150ms',
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--background-secondary)')}
      onMouseLeave={(e) => (e.currentTarget.style.background = notification.read ? 'transparent' : 'color-mix(in oklab, var(--brand-primary) 4%, transparent)')}
    >
      {/* Icon */}
      <div
        style={{
          width: 32,
          height: 32,
          borderRadius: 'var(--radius-sm)',
          background: style.bg,
          color: style.color,
          display: 'grid',
          placeItems: 'center',
          flex: 'none',
        }}
      >
        <Icon name={style.icon as any} size={16} />
      </div>

      {/* Content */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            marginBottom: 4,
          }}
        >
          <div
            style={{
              fontWeight: 600,
              fontSize: 13,
              color: 'var(--text-primary)',
              flex: 1,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {notification.title}
          </div>
          {!notification.read && (
            <div
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: 'var(--brand-primary)',
                flex: 'none',
              }}
            />
          )}
        </div>
        <div
          style={{
            fontSize: 12,
            color: 'var(--text-secondary)',
            lineHeight: 1.4,
            marginBottom: 6,
            display: '-webkit-box',
            overflow: 'hidden',
          } as any}
          className="webkit-line-clamp-2"
        >
          {notification.message}
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 11,
            color: 'var(--text-tertiary)',
          }}
        >
          <span>{formatTime(notification.timestamp)}</span>
          {notification.actionLabel && (
            <>
              <span>•</span>
              <a
                href={notification.actionUrl || '#'}
                style={{
                  color: 'var(--brand-primary)',
                  textDecoration: 'none',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {notification.actionLabel}
              </a>
            </>
          )}
        </div>
      </div>

      {/* Delete Button */}
      <button
        className="icon-btn"
        onClick={(e) => {
          e.stopPropagation();
          deleteNotification(notification.id);
        }}
        style={{
          width: 28,
          height: 28,
          flex: 'none',
          opacity: 0.6,
          transition: 'opacity 150ms',
        }}
        onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
        onMouseLeave={(e) => (e.currentTarget.style.opacity = '0.6')}
      >
        <Icon name="x" size={14} />
      </button>
    </div>
  );
}
