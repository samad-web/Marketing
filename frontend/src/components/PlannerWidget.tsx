import { Icon } from './Icon';
import { Card } from './ui';

export function PlannerWidget() {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const daysInMonth = lastDay.getDate();
  const startingDayOfWeek = firstDay.getDay();

  const events = [
    { date: 2, title: 'Independence Day', icon: 'flag' },
    { date: 8, title: 'Campaign Deadline', icon: 'alert' },
    { date: 15, title: 'Monthly Review', icon: 'check-circle' }
  ];

  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const blanks = Array.from({ length: startingDayOfWeek }, () => null);
  const calendarDays = [...blanks, ...days];

  const monthName = new Date(year, month).toLocaleString('default', { month: 'long' });

  return (
    <Card title={`${monthName} ${year}`} sub="Upcoming events and deadlines">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
          <div
            key={day}
            style={{
              fontSize: 10,
              fontWeight: 700,
              color: 'var(--text-tertiary)',
              textAlign: 'center',
              padding: '8px 4px',
              textTransform: 'uppercase'
            }}
          >
            {day}
          </div>
        ))}

        {calendarDays.map((day, i) => {
          const event = events.find(e => e.date === day);
          const isToday = day === today.getDate();

          return (
            <div
              key={i}
              style={{
                padding: '8px 4px',
                borderRadius: 'var(--radius-sm)',
                background: isToday ? 'var(--brand-accent-soft)' : event ? 'var(--background-surface-hover)' : 'transparent',
                border: isToday ? `2px solid var(--brand-accent-primary)` : event ? '1px solid var(--border-subtle)' : 'none',
                textAlign: 'center',
                minHeight: 40,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 2,
                cursor: event ? 'pointer' : 'default',
                transition: 'all 150ms'
              }}
              title={event ? event.title : ''}
            >
              {day && (
                <>
                  <div
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: isToday ? 'var(--brand-accent-primary)' : 'var(--text-primary)'
                    }}
                  >
                    {day}
                  </div>
                  {event && <Icon name={event.icon} size={12} style={{ color: 'var(--brand-accent-primary)' }} />}
                </>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
