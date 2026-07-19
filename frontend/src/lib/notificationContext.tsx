import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';

export type NotificationCategory = 'success' | 'info' | 'warning' | 'error' | 'ai' | 'schedule' | 'campaign' | 'system';

export interface Notification {
  id: string;
  title: string;
  message: string;
  category: NotificationCategory;
  icon?: string;
  timestamp: Date;
  read: boolean;
  actionUrl?: string;
  actionLabel?: string;
}

interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  addNotification: (notification: Omit<Notification, 'id' | 'timestamp' | 'read'>) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  deleteNotification: (id: string) => void;
  clearAll: () => void;
}

const NotificationCtx = createContext<NotificationContextType | null>(null);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<Notification[]>([
    {
      id: 'notif-1',
      title: 'Poster Generated',
      message: 'Your "Summer Campaign" poster set is ready for review',
      category: 'success',
      timestamp: new Date(Date.now() - 5 * 60000),
      read: false,
      actionUrl: '/posters',
      actionLabel: 'View',
    },
    {
      id: 'notif-2',
      title: 'Campaign Published',
      message: 'Your "Black Friday" campaign has been scheduled for tomorrow at 9 AM',
      category: 'schedule',
      timestamp: new Date(Date.now() - 15 * 60000),
      read: false,
      actionUrl: '/schedule',
      actionLabel: 'View Schedule',
    },
    {
      id: 'notif-3',
      title: 'System Alert',
      message: 'Rate limit approaching. You have 2 generations remaining this hour.',
      category: 'warning',
      timestamp: new Date(Date.now() - 1 * 3600000),
      read: true,
    },
    {
      id: 'notif-4',
      title: 'Generation Failed',
      message: 'Failed to generate posters for "Q4 Content". Check your template and try again.',
      category: 'error',
      timestamp: new Date(Date.now() - 4 * 3600000),
      read: true,
      actionUrl: '/generate',
      actionLabel: 'Retry',
    },
    {
      id: 'notif-5',
      title: 'Template Saved',
      message: 'Your "Instagram Reels" template has been updated successfully',
      category: 'info',
      timestamp: new Date(Date.now() - 1 * 86400000),
      read: true,
    },
  ]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const addNotification = useCallback((notification: Omit<Notification, 'id' | 'timestamp' | 'read'>) => {
    const id = `notif-${Date.now()}-${Math.random()}`;
    setNotifications((prev) => [
      {
        ...notification,
        id,
        timestamp: new Date(),
        read: false,
      },
      ...prev,
    ]);
  }, []);

  const markAsRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const deleteNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const clearAll = useCallback(() => {
    setNotifications([]);
  }, []);

  return (
    <NotificationCtx.Provider value={{ notifications, unreadCount, addNotification, markAsRead, markAllAsRead, deleteNotification, clearAll }}>
      {children}
    </NotificationCtx.Provider>
  );
}

export function useNotifications(): NotificationContextType {
  const ctx = useContext(NotificationCtx);
  if (!ctx) throw new Error('useNotifications must be used within NotificationProvider');
  return ctx;
}
