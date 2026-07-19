import { Icon } from './Icon';
import { useNotifications } from '../lib/notificationContext';
import { NotificationItem } from './NotificationItem';

export function NotificationPanel({ onClose }: { onClose: () => void }) {
  const { notifications, unreadCount, markAllAsRead, clearAll } = useNotifications();

  const groupedNotifications = notifications.reduce((acc, notif) => {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    let group = 'Earlier';
    if (notif.timestamp.toDateString() === today.toDateString()) {
      group = 'Today';
    } else if (notif.timestamp.toDateString() === yesterday.toDateString()) {
      group = 'Yesterday';
    }

    if (!acc[group]) acc[group] = [];
    acc[group].push(notif);
    return acc;
  }, {} as Record<string, typeof notifications>);

  const groupOrder = ['Today', 'Yesterday', 'Earlier'];

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'absolute',
        top: '100%',
        right: 0,
        marginTop: 8,
        width: 420,
        maxWidth: 'calc(100vw - 20px)',
        borderRadius: 'var(--radius-md)',
        background: 'var(--background-surface)',
        border: '1px solid var(--border-default)',
        boxShadow: 'var(--shadow-lg)',
        zIndex: 1000,
        display: 'flex',
        flexDirection: 'column',
        maxHeight: '80vh',
        overflow: 'hidden',
        animation: 'slideUp 300ms cubic-bezier(0.4, 0, 0.2, 1) both',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: 16,
          borderBottom: '1px solid var(--border-default)',
          flex: 'none',
        }}
      >
        <div>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, fontFamily: 'var(--font-display)' }}>
            Notifications
          </h3>
          {unreadCount > 0 && (
            <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
              {unreadCount} unread
            </span>
          )}
        </div>
        <button
          className="icon-btn"
          onClick={onClose}
          style={{ width: 28, height: 28 }}
        >
          <Icon name="x" size={16} />
        </button>
      </div>

      {/* Action Buttons */}
      {notifications.length > 0 && (
        <div
          style={{
            display: 'flex',
            gap: 8,
            padding: '12px 16px',
            borderBottom: '1px solid var(--border-default)',
            flex: 'none',
            flexWrap: 'wrap',
          }}
        >
          {unreadCount > 0 && (
            <button
              className="btn btn-ghost btn-sm"
              onClick={markAllAsRead}
              style={{ fontSize: 12 }}
            >
              <Icon name="check-circle" size={14} />
              Mark all as read
            </button>
          )}
          {notifications.length > 0 && (
            <button
              className="btn btn-ghost btn-sm"
              onClick={clearAll}
              style={{ fontSize: 12, marginLeft: 'auto' }}
            >
              <Icon name="trash" size={14} />
              Clear all
            </button>
          )}
        </div>
      )}

      {/* Notification List */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
        }}
      >
        {notifications.length === 0 ? (
          <div
            style={{
              display: 'grid',
              placeItems: 'center',
              padding: '60px 20px',
              textAlign: 'center',
              color: 'var(--text-tertiary)',
            }}
          >
            <Icon name="inbox" size={32} style={{ marginBottom: 12, opacity: 0.5 }} />
            <div style={{ fontSize: 14, fontWeight: 600 }}>All caught up!</div>
            <div style={{ fontSize: 12, marginTop: 4 }}>You have no notifications</div>
          </div>
        ) : (
          groupOrder.map((group) =>
            groupedNotifications[group] ? (
              <div key={group}>
                <div
                  style={{
                    padding: '12px 16px 8px 16px',
                    fontSize: 11,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    color: 'var(--text-tertiary)',
                    backgroundColor: 'var(--background-secondary)',
                    position: 'sticky',
                    top: 0,
                    zIndex: 10,
                  }}
                >
                  {group}
                </div>
                {groupedNotifications[group]!.map((notif) => (
                  <NotificationItem key={notif.id} notification={notif} />
                ))}
              </div>
            ) : null
          )
        )}
      </div>
    </div>
  );
}
