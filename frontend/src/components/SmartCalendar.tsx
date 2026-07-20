/* ===== Smart Content Calendar -- Month/Week/Day/Agenda views with drag-drop and AI suggestions ===== */
import { useState } from 'react';
import { Icon } from './Icon';
import { Card } from './ui';
import {
  MOCK_SCHEDULED_POSTS,
  MOCK_HOLIDAYS,
  getPostsForDate,
  getPostsForMonth,
  getPostsForWeek,
  getHolidaysForMonth,
  getHolidayForDate,
  formatDateForDisplay,
  formatTimeForDisplay,
  getChannelColor,
  getStatusColor,
  type ScheduledPost,
  type HolidayEvent
} from '../lib/mockData/schedule';

type ViewType = 'month' | 'week' | 'day' | 'agenda';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

/* ===== Month View ===== */
function MonthView({ year, month, onSelectDate }: { year: number; month: number; onSelectDate: (date: string) => void }) {
  const holidays = getHolidaysForMonth(year, month);
  const posts = getPostsForMonth(year, month);

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: (number | null)[] = Array(firstDay).fill(null);
  for (let i = 1; i <= daysInMonth; i++) cells.push(i);

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(7, 1fr)',
        gap: 1,
        background: 'var(--line)',
        borderRadius: 'var(--radius)',
        overflow: 'hidden'
      }}
    >
      {/* Header */}
      {DAYS.map((day) => (
        <div
          key={day}
          style={{
            padding: 12,
            background: 'var(--background-secondary-subtle)',
            fontSize: 11,
            fontWeight: 700,
            textAlign: 'center',
            color: 'var(--ink-2)'
          }}
        >
          {day}
        </div>
      ))}

      {/* Days */}
      {cells.map((day, idx) => {
        const dateStr = day ? `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}` : '';
        const dayPosts = day ? getPostsForDate(dateStr) : [];
        const holiday = day ? getHolidayForDate(dateStr) : undefined;
        const isToday = day && new Date().toISOString().split('T')[0] === dateStr;

        return (
          <div
            key={idx}
            onClick={() => day && onSelectDate(dateStr)}
            style={{
              minHeight: 100,
              padding: 8,
              background: 'var(--surface)',
              borderRight: idx % 7 !== 6 ? '1px solid var(--line)' : 'none',
              borderBottom: idx < cells.length - 7 ? '1px solid var(--line)' : 'none',
              cursor: day ? 'pointer' : 'default',
              opacity: day ? 1 : 0.3,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
              transition: 'all 0.2s',
              position: 'relative'
            }}
            onMouseEnter={(e) => {
              if (day) {
                (e.currentTarget as HTMLElement).style.background = 'var(--background-secondary-subtle)';
                (e.currentTarget as HTMLElement).style.boxShadow = 'inset 0 0 0 2px var(--line)';
              }
            }}
            onMouseLeave={(e) => {
              if (day) {
                (e.currentTarget as HTMLElement).style.background = 'var(--surface)';
                (e.currentTarget as HTMLElement).style.boxShadow = 'none';
              }
            }}
          >
            {/* Date number */}
            {day && (
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: isToday ? 'var(--brand)' : 'var(--ink)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4
                }}
              >
                {day}
                {isToday && <div style={{ width: 4, height: 4, borderRadius: '50%', background: 'var(--brand)' }} />}
              </div>
            )}

            {/* Holiday indicator */}
            {holiday && (
              <div
                style={{
                  fontSize: 10,
                  fontWeight: 600,
                  background: '#F2F3F5',
                  color: '#65676B',
                  padding: '2px 6px',
                  borderRadius: 'var(--radius-sm)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                {holiday.emoji} {holiday.name.split(' ')[0]}
              </div>
            )}

            {/* Post indicators */}
            {dayPosts.length > 0 && (
              <div style={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                {dayPosts.slice(0, 3).map((post) => (
                  <div
                    key={post.id}
                    style={{
                      width: 4,
                      height: 4,
                      borderRadius: '50%',
                      background: getChannelColor(post.channels[0])
                    }}
                    title={post.title}
                  />
                ))}
                {dayPosts.length > 3 && (
                  <div style={{ fontSize: 9, color: 'var(--ink-3)' }}>+{dayPosts.length - 3}</div>
                )}
              </div>
            )}

            {/* Post count */}
            {dayPosts.length > 0 && (
              <div style={{ fontSize: 10, color: 'var(--ink-3)', marginTop: 'auto' }}>
                {dayPosts.length} post{dayPosts.length !== 1 ? 's' : ''}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ===== Week View ===== */
function WeekView({ startDate, onSelectDate }: { startDate: Date; onSelectDate: (date: string) => void }) {
  const weekPosts = getPostsForWeek(startDate);
  const days: Date[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(startDate);
    d.setDate(d.getDate() + i);
    days.push(d);
  }

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(7, 1fr)',
        gap: 1,
        background: 'var(--line)',
        borderRadius: 'var(--radius)',
        overflow: 'hidden'
      }}
    >
      {days.map((day, idx) => {
        const dateStr = day.toISOString().split('T')[0];
        const dayPosts = weekPosts.filter(p => p.scheduledDate === dateStr);
        const isToday = dateStr === new Date().toISOString().split('T')[0];

        return (
          <div
            key={idx}
            onClick={() => onSelectDate(dateStr)}
            style={{
              minHeight: 200,
              padding: 12,
              background: 'var(--surface)',
              borderRight: idx !== 6 ? '1px solid var(--line)' : 'none',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLElement).style.background = 'var(--background-secondary-subtle)';
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLElement).style.background = 'var(--surface)';
            }}
          >
            {/* Day header */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--ink-3)', textTransform: 'uppercase' }}>
                {DAYS[day.getDay()]}
              </div>
              <div
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  color: isToday ? 'var(--brand)' : 'var(--ink)'
                }}
              >
                {day.getDate()}
              </div>
            </div>

            {/* Posts */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1, minHeight: 0, overflow: 'auto' }}>
              {dayPosts.map((post) => (
                <div
                  key={post.id}
                  style={{
                    padding: 8,
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--line)',
                    borderLeft: `3px solid ${getChannelColor(post.channels[0])}`,
                    fontSize: 10,
                    flex: 'none'
                  }}
                  title={post.title}
                >
                  <div style={{ fontWeight: 600, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {post.title}
                  </div>
                  <div style={{ fontSize: 9, color: 'var(--ink-3)', marginTop: 2 }}>
                    {formatTimeForDisplay(post.scheduledTime)}
                  </div>
                </div>
              ))}
              {dayPosts.length === 0 && (
                <div style={{ fontSize: 10, color: 'var(--ink-3)', opacity: 0.5 }}>No posts</div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ===== Day View ===== */
function DayView({ date }: { date: string }) {
  const dayPosts = getPostsForDate(date);
  const holiday = getHolidayForDate(date);

  return (
    <Card title={formatDateForDisplay(date)} sub={`${dayPosts.length} post${dayPosts.length !== 1 ? 's' : ''} scheduled`}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {holiday && (
          <div
            style={{
              padding: 12,
              borderRadius: 'var(--radius)',
              background: '#FFFBF0',
              borderLeft: '4px solid #FFA500',
              display: 'flex',
              gap: 8,
              alignItems: 'center'
            }}
          >
            <div style={{ fontSize: 20 }}>{holiday.emoji}</div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#FF6B00' }}>{holiday.name}</div>
              <div style={{ fontSize: 11, color: '#CC5200', marginTop: 2 }}>
                {holiday.category === 'holiday' ? 'Public Holiday' : holiday.category === 'event' ? 'Major Event' : 'Awareness Day'}
              </div>
            </div>
          </div>
        )}

        {dayPosts.length > 0 ? (
          dayPosts.map((post) => (
            <div
              key={post.id}
              style={{
                padding: 12,
                borderRadius: 'var(--radius)',
                border: '1px solid var(--line)',
                display: 'flex',
                gap: 12,
                alignItems: 'center'
              }}
            >
              {/* Thumbnail */}
              <div
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: 'var(--radius-sm)',
                  background: 'linear-gradient(135deg, var(--brand) 0%, var(--background-secondary) 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flex: 'none'
                }}
              >
                <Icon name="image" size={24} style={{ color: 'rgba(255, 255, 255, 0.4)' }} />
              </div>

              {/* Post info */}
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}>{post.title}</div>
                <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 4, display: 'flex', gap: 8 }}>
                  <span>{formatTimeForDisplay(post.scheduledTime)}</span>
                  <span style={{ width: 1, background: 'var(--line)' }} />
                  <span>{post.channels.slice(0, 2).join(', ')}</span>
                </div>
                {post.channels.length > 2 && (
                  <div style={{ fontSize: 10, color: 'var(--ink-3)', marginTop: 2 }}>
                    +{post.channels.length - 2} more channel{post.channels.length - 2 !== 1 ? 's' : ''}
                  </div>
                )}
              </div>

              {/* Status badge */}
              <div
                style={{
                  padding: '6px 10px',
                  borderRadius: 'var(--radius-sm)',
                  background: getStatusColor(post.status) + '20',
                  color: getStatusColor(post.status),
                  fontSize: 10,
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  flex: 'none'
                }}
              >
                {post.status}
              </div>

              {/* AI indicator */}
              {post.aiSuggested && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '6px 10px',
                    borderRadius: 'var(--radius-sm)',
                    background: '#6B2BF220',
                    color: '#6B2BF2',
                    fontSize: 10,
                    fontWeight: 600,
                    flex: 'none'
                  }}
                  title={`AI confidence: ${post.aiConfidence}%`}
                >
                  <Icon name="sparkles" size={12} />
                  {post.aiConfidence}%
                </div>
              )}
            </div>
          ))
        ) : (
          <div
            style={{
              textAlign: 'center',
              padding: 32,
              color: 'var(--ink-3)'
            }}
          >
            <Icon name="calendar" size={32} style={{ marginBottom: 12, opacity: 0.3 }} />
            <div>No posts scheduled for this day</div>
          </div>
        )}
      </div>
    </Card>
  );
}

/* ===== Agenda View ===== */
function AgendaView() {
  const upcomingPosts = MOCK_SCHEDULED_POSTS.filter(
    p => new Date(p.scheduledDate) >= new Date()
  ).sort((a, b) => new Date(a.scheduledDate).getTime() - new Date(b.scheduledDate).getTime());

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {upcomingPosts.map((post, idx) => {
        const prevDate = idx > 0 ? upcomingPosts[idx - 1].scheduledDate : null;
        const showDateHeader = post.scheduledDate !== prevDate;

        return (
          <div key={post.id}>
            {showDateHeader && (
              <div
                style={{
                  padding: '12px 16px',
                  background: 'var(--background-secondary-subtle)',
                  fontSize: 12,
                  fontWeight: 700,
                  color: 'var(--ink-2)',
                  marginTop: idx > 0 ? 12 : 0
                }}
              >
                {formatDateForDisplay(post.scheduledDate)}
              </div>
            )}
            <div
              style={{
                padding: 12,
                borderBottom: '1px solid var(--line)',
                display: 'flex',
                gap: 12,
                alignItems: 'center'
              }}
            >
              {/* Time */}
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: 'var(--brand)',
                  minWidth: 50,
                  flex: 'none'
                }}
              >
                {formatTimeForDisplay(post.scheduledTime)}
              </div>

              {/* Post info */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink)' }}>{post.title}</div>
                <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 2 }}>
                  {post.channels.join(', ')}
                </div>
              </div>

              {/* Status */}
              <div
                style={{
                  padding: '4px 8px',
                  borderRadius: 'var(--radius-sm)',
                  background: getStatusColor(post.status) + '20',
                  color: getStatusColor(post.status),
                  fontSize: 9,
                  fontWeight: 600,
                  flex: 'none'
                }}
              >
                {post.status}
              </div>

              {/* AI indicator */}
              {post.aiSuggested && (
                <Icon name="sparkles" size={14} style={{ color: '#6B2BF2', flex: 'none' }} />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ===== Main Smart Calendar Component ===== */
export function SmartCalendar() {
  const [view, setView] = useState<ViewType>('month');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const handlePrevWeek = () => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() - 7);
    setCurrentDate(d);
  };

  const handleNextWeek = () => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() + 7);
    setCurrentDate(d);
  };

  const handleToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDate(today.toISOString().split('T')[0]);
  };

  const getWeekStart = (date: Date) => {
    const d = new Date(date);
    d.setDate(d.getDate() - d.getDay());
    return d;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
      {/* Header */}
      <Card>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, justifyContent: 'space-between', flexWrap: 'wrap' }}>
          {/* View selector */}
          <div style={{ display: 'flex', gap: 8 }}>
            {(['month', 'week', 'day', 'agenda'] as ViewType[]).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                style={{
                  padding: '8px 12px',
                  fontSize: 12,
                  fontWeight: 600,
                  borderRadius: 'var(--radius-sm)',
                  border: v === view ? '2px solid var(--brand)' : '1px solid var(--line)',
                  background: v === view ? 'var(--brand)08' : 'transparent',
                  color: v === view ? 'var(--brand)' : 'var(--ink)',
                  cursor: 'pointer',
                  textTransform: 'capitalize',
                  transition: 'all 0.2s'
                }}
              >
                {v}
              </button>
            ))}
          </div>

          {/* Navigation */}
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button className="icon-btn" onClick={view === 'month' ? handlePrevMonth : handlePrevWeek} title="Previous">
              <Icon name="chevron-left" size={16} />
            </button>
            <button className="btn btn-secondary btn-sm" onClick={handleToday}>
              Today
            </button>
            <button className="icon-btn" onClick={view === 'month' ? handleNextMonth : handleNextWeek} title="Next">
              <Icon name="chevron-right" size={16} />
            </button>
          </div>

          {/* Title */}
          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--ink)', textAlign: 'center', flex: 1, minWidth: 200 }}>
            {view === 'month' && `${MONTHS[month]} ${year}`}
            {view === 'week' && `Week of ${getWeekStart(currentDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`}
            {view === 'day' && formatDateForDisplay(selectedDate)}
            {view === 'agenda' && 'Upcoming Posts'}
          </div>
        </div>
      </Card>

      {/* Calendar View */}
      {view === 'month' && <MonthView year={year} month={month} onSelectDate={setSelectedDate} />}
      {view === 'week' && <WeekView startDate={getWeekStart(currentDate)} onSelectDate={setSelectedDate} />}
      {view === 'day' && <DayView date={selectedDate} />}
      {view === 'agenda' && <Card title="Upcoming Posts"><AgendaView /></Card>}
    </div>
  );
}
