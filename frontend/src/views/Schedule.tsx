/* ===== Schedule & Planning -- Content calendar with planning tools and scheduling ===== */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { SmartCalendar } from '../components/SmartCalendar';
import { PlannerWidget } from '../components/PlannerWidget';
import { Page, Card } from '../components/ui';
import { PageHeader, Breadcrumb } from '../components/Navigation';
import { EmptyState } from '../components/EmptyState';
import { useApp } from '../lib/appContext';

export default function ScheduleView() {
  const { client, toast } = useApp();
  const navigate = useNavigate();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  if (!client) {
    return (
      <Page>
        <PageHeader title="Schedule" description="No client selected" />
        <EmptyState
          icon="users"
          title="No client selected"
          description="Pick a client from the Clients Hub to manage its schedules."
          primaryAction={{
            label: 'Go to Clients',
            icon: 'users',
            onClick: () => navigate('/admin'),
          }}
        />
      </Page>
    );
  }

  return (
    <Page>
      <Breadcrumb />
      <PageHeader
        title="Schedule & Planning"
        description="View, manage, and schedule your posters across multiple channels"
        secondaryAction={{
          label: 'Generate Now',
          icon: 'sparkles',
          onClick: () => navigate('/generate')
        }}
      />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 'var(--gap)', alignItems: 'start' }}>
        {/* Main Calendar */}
        <SmartCalendar />

        {/* Planning Sidebar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
          <PlannerWidget />

          {/* Planning Quick Actions */}
          <Card title="Quick Actions" sub="Schedule management">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button className="btn btn-primary" onClick={() => navigate('/generate')} style={{ width: '100%' }}>
                <Icon name="sparkles" size={14} />Generate New
              </button>
              <button className="btn btn-ghost" onClick={() => navigate('/sheet')} style={{ width: '100%' }}>
                <Icon name="sheet" size={14} />From Sheet
              </button>
              <button className="btn btn-ghost" onClick={() => navigate('/posters')} style={{ width: '100%' }}>
                <Icon name="images" size={14} />View Posters
              </button>
            </div>
          </Card>

          {/* Planning Tips */}
          <Card title="Planning Tips" sub="Best practices">
            <div style={{ fontSize: 12, color: 'var(--ink-3)', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div>
                <b style={{ color: 'var(--ink-2)' }}>💡 Batch Create</b>
                <p style={{ margin: '2px 0 0', fontSize: 11 }}>Generate multiple posters at once from your sheet.</p>
              </div>
              <div>
                <b style={{ color: 'var(--ink-2)' }}>📅 Plan Ahead</b>
                <p style={{ margin: '2px 0 0', fontSize: 11 }}>Schedule posts weeks in advance across channels.</p>
              </div>
              <div>
                <b style={{ color: 'var(--ink-2)' }}>✨ Recurring Posts</b>
                <p style={{ margin: '2px 0 0', fontSize: 11 }}>Set daily, weekly, or monthly recurring sends.</p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </Page>
  );
}
