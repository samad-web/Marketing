import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import type { ContentCalendar, ScheduledContent, HolidayEvent } from '../../types/calendar';
import SchedulingModal from './SchedulingModal';
import CalendarDay from './CalendarDay';

export default function CalendarView() {
  const { clientId } = useParams<{ clientId: string }>();
  const [calendar, setCalendar] = useState<ContentCalendar | null>(null);
  const [holidays, setHolidays] = useState<HolidayEvent[]>([]);
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth() + 1);
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [loading, setLoading] = useState(true);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  useEffect(() => {
    fetchCalendar();
  }, [clientId, currentMonth, currentYear]);

  async function fetchCalendar() {
    setLoading(true);
    try {
      const [calRes, holRes] = await Promise.all([
        api.get(`/clients/${clientId}/calendar`, {
          params: { month: currentMonth, year: currentYear },
        }),
        api.get(`/clients/${clientId}/calendar/holidays`, {
          params: { month: currentMonth, year: currentYear },
        }),
      ]);
      setCalendar(calRes.data);
      setHolidays(holRes.data);
    } catch (error) {
      console.error('Failed to fetch calendar', error);
    } finally {
      setLoading(false);
    }
  }

  function getDaysInMonth(month: number, year: number) {
    return new Date(year, month, 0).getDate();
  }

  function getFirstDayOfMonth(month: number, year: number) {
    return new Date(year, month - 1, 1).getDay();
  }

  function handlePrevMonth() {
    if (currentMonth === 1) {
      setCurrentMonth(12);
      setCurrentYear(currentYear - 1);
    } else {
      setCurrentMonth(currentMonth - 1);
    }
  }

  function handleNextMonth() {
    if (currentMonth === 12) {
      setCurrentMonth(1);
      setCurrentYear(currentYear + 1);
    } else {
      setCurrentMonth(currentMonth + 1);
    }
  }

  function handleDateClick(date: number) {
    const dateObj = new Date(currentYear, currentMonth - 1, date);
    setSelectedDate(dateObj);
    setShowScheduleModal(true);
  }

  if (loading) {
    return <div className="text-center py-12">Loading calendar...</div>;
  }

  const daysInMonth = getDaysInMonth(currentMonth, currentYear);
  const firstDay = getFirstDayOfMonth(currentMonth, currentYear);
  const monthName = new Date(currentYear, currentMonth - 1).toLocaleString('default', { month: 'long' });
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const emptyDays = Array.from({ length: firstDay }, (_, i) => i);

  const contentByDate = (calendar?.events || []).reduce((acc, event) => {
    const date = parseInt(event.scheduledDate.split('-')[2]);
    if (!acc[date]) acc[date] = [];
    acc[date].push(event);
    return acc;
  }, {} as Record<number, ScheduledContent[]>);

  return (
    <div className="content-calendar">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Content Calendar</h1>
        <button
          className="btn btn-primary"
          onClick={() => {
            setSelectedDate(new Date(currentYear, currentMonth - 1, 1));
            setShowScheduleModal(true);
          }}
        >
          + Schedule Content
        </button>
      </div>

      <div className="card bg-base-100 shadow-lg">
        <div className="card-body">
          <div className="flex justify-between items-center mb-6">
            <button className="btn btn-sm btn-ghost" onClick={handlePrevMonth}>
              ← Prev
            </button>
            <h2 className="text-2xl font-bold">
              {monthName} {currentYear}
            </h2>
            <button className="btn btn-sm btn-ghost" onClick={handleNextMonth}>
              Next →
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="table table-compact w-full">
              <thead>
                <tr className="bg-base-200">
                  <th>Sun</th>
                  <th>Mon</th>
                  <th>Tue</th>
                  <th>Wed</th>
                  <th>Thu</th>
                  <th>Fri</th>
                  <th>Sat</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: Math.ceil((daysInMonth + firstDay) / 7) }).map((_, week) => (
                  <tr key={week} className="h-24 border">
                    {Array.from({ length: 7 }).map((_, day) => {
                      const dayNum = week * 7 + day - firstDay + 1;
                      const isCurrentMonth = dayNum > 0 && dayNum <= daysInMonth;
                      const date = isCurrentMonth ? dayNum : null;
                      const holiday = isCurrentMonth
                        ? holidays.find(h => parseInt(h.date.split('-')[2]) === dayNum)
                        : null;
                      const content = isCurrentMonth ? contentByDate[dayNum] : [];

                      return (
                        <td
                          key={day}
                          className={`border p-2 cursor-pointer hover:bg-base-200 ${
                            !isCurrentMonth ? 'bg-base-100 opacity-50' : ''
                          }`}
                          onClick={() => isCurrentMonth && date && handleDateClick(date)}
                        >
                          {isCurrentMonth && (
                            <div className="h-full flex flex-col">
                              <span className="font-bold text-lg">{date}</span>
                              {holiday && (
                                <span className="badge badge-sm badge-warning">{holiday.name}</span>
                              )}
                              <div className="flex flex-wrap gap-1 mt-1">
                                {content.slice(0, 2).map(c => (
                                  <CalendarDay
                                    key={c.id}
                                    content={c}
                                    onUpdate={fetchCalendar}
                                  />
                                ))}
                                {content.length > 2 && (
                                  <span className="text-xs text-gray-500">+{content.length - 2}</span>
                                )}
                              </div>
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {showScheduleModal && (
        <SchedulingModal
          clientId={clientId!}
          initialDate={selectedDate}
          onClose={() => setShowScheduleModal(false)}
          onSuccess={() => {
            fetchCalendar();
            setShowScheduleModal(false);
          }}
        />
      )}
    </div>
  );
}
