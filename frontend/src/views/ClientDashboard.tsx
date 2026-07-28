/* ===== Per-client dashboard — opened from Global admin's Clients grid.
   One client in focus: KPIs + connection status, quick links into that
   client's tools, today's tasks, AI recommendations, upcoming WhatsApp sends,
   and recent activity (send + sync). ===== */
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { Page, PageHead, Kpi, Card, StatusPill } from '../components/ui';
import { PageHeader, Breadcrumb } from '../components/Navigation';
import { AsyncBoundary, Empty } from '../components/Async';
import { MarketingTaskList } from '../components/MarketingTaskList';
import { RecommendationCard } from '../components/RecommendationCard';
import { useApp } from '../lib/appContext';
import { useAsync } from '../lib/useAsync';
import { api, type PosterSetDTO, type SendLogDTO, type SyncLogDTO } from '../lib/api';
import { posterAsPresentation, clientColor } from '../lib/data';
import { MOCK_TASKS, MOCK_RECOMMENDATIONS } from '../lib/mockData/workspace';
import { useState } from 'react';

function fmtDateTime(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}
const qsum = (q?: Record<string, number>) => (q ? (q.waiting ?? 0) + (q.active ?? 0) + (q.delayed ?? 0) : 0);

/** Quick links into the focused client's workspace tools. */
const TOOLS: { to: string; icon: string; label: string; desc: string }[] = [
  { to: '/sheet', icon: 'sheet', label: 'Sheet', desc: 'Plan poster concepts' },
  { to: '/posters', icon: 'images', label: 'Posters', desc: 'Generated sets' },
  { to: '/schedule', icon: 'calendar', label: 'Schedule', desc: 'Upcoming sends' },
  { to: '/ai', icon: 'sparkles', label: 'AI Studio', desc: 'Generate with AI' },
  { to: '/settings', icon: 'cog', label: 'Settings', desc: 'Client details' },
];

export default function ClientDashboardView() {
  const { client } = useApp();
  const navigate = useNavigate();

  if (!client) {
    return (
      <Page>
        <PageHead title="Client dashboard" sub="No client selected" />
        <Card>
          <Empty label="Pick a client from Global admin to open its dashboard." />
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 12 }}>
            <button className="btn btn-primary" onClick={() => navigate('/admin')}><Icon name="users" size={16} />Go to clients</button>
          </div>
        </Card>
      </Page>
    );
  }

  return <Dashboard key={client.id} />;
}

function Dashboard() {
  const { client, toast } = useApp();
  const navigate = useNavigate();
  const cid = client!.id;

  const [tasks, setTasks] = useState(MOCK_TASKS);
  const [recommendations, setRecommendations] = useState(MOCK_RECOMMENDATIONS);

  const stats = useAsync(() => api.stats(), [], { key: 'stats' });
  const overview = useAsync(() => api.overview(cid), [cid], { key: `overview:${cid}` });
  const schedule = useAsync(() => api.getSchedule(cid), [cid], { key: `schedule:${cid}` });
  const sendLogs = useAsync(() => api.logs(cid), [cid], { key: `logs:${cid}` });
  const syncLogs = useAsync(() => api.syncLogs(cid), [cid], { key: `synclogs:${cid}` });

  const refreshAll = () => { stats.refetch(); overview.refetch(); schedule.refetch(); sendLogs.refetch(); syncLogs.refetch(); };
  const accent = clientColor(client!.slug);

  const handleCompleteTask = (id: string) => {
    setTasks(tasks.map(t => t.id === id ? { ...t, completed: !t.completed } : t));
  };

  const handleDismissRecommendation = (id: string) => {
    setRecommendations(recommendations.filter(r => r.id !== id));
  };

  const connections: { label: string; ok: boolean; detail: string }[] = [
    { label: 'WhatsApp', ok: !!client!.phone, detail: client!.phone || 'No number' },
    { label: 'Sheet', ok: !!client!.sheetId, detail: client!.sheetId ? 'Connected' : 'Not set' },
    { label: 'Drive', ok: !!client!.driveFolderId, detail: client!.driveFolderId ? 'Connected' : 'Not set' },
    { label: 'Evolution', ok: !!client!.evolutionInstance, detail: client!.evolutionInstance || 'Default instance' },
  ];

  return (
    <Page>
      <Breadcrumb />
      <PageHeader
        title={client!.name}
        description={`Client dashboard · ${client!.timezone}`}
        action={{
          label: 'Settings',
          icon: 'cog',
          onClick: () => navigate('/settings'),
        }}
        secondaryAction={{
          label: 'Refresh',
          icon: 'refresh',
          onClick: refreshAll,
        }}
      />

      {/* KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--gap)' }}>
        <AsyncBoundary state={overview}>{(o) => <Kpi label="Poster sets" value={o.setCount} accent={accent} />}</AsyncBoundary>
        <AsyncBoundary state={overview}>{(o) => <Kpi label="Posters" value={o.posterCount} />}</AsyncBoundary>
        <AsyncBoundary state={stats}>{(s) => <Kpi label="Generating" value={qsum(s.queue?.generate)} accent="var(--queued)" />}</AsyncBoundary>
        <AsyncBoundary state={stats}>{(s) => <Kpi label="Sending queue" value={qsum(s.queue?.dispatch)} accent="var(--brand)" />}</AsyncBoundary>
      </div>

      {/* Connection status */}
      <Card title="Connections" sub="Integrations powering this client">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px,1fr))', gap: 10 }}>
          {connections.map((c) => (
            <div key={c.label} style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '11px 13px', borderRadius: 11, border: '1px solid var(--line)', background: 'var(--surface-2)' }}>
              <span style={{ width: 34, height: 34, borderRadius: 9, flex: 'none', display: 'grid', placeItems: 'center', background: `color-mix(in oklab, ${c.ok ? 'var(--ok)' : 'var(--err)'} 14%, transparent)`, color: c.ok ? 'var(--ok)' : 'var(--err)' }}>
                <Icon name={c.ok ? 'check' : 'x'} size={16} />
              </span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{c.label}</div>
                <div style={{ fontSize: 11.5, color: 'var(--ink-3)', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.detail}</div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Quick links */}
      <Card title="Workspace" sub="Jump into this client's tools">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px,1fr))', gap: 10 }}>
          {TOOLS.map((t) => (
            <button key={t.to} className="card" onClick={() => navigate(t.to)}
              style={{ padding: 14, display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', cursor: 'pointer', background: 'var(--surface)' }}>
              <span style={{ width: 38, height: 38, borderRadius: 10, flex: 'none', display: 'grid', placeItems: 'center', background: `color-mix(in oklab, ${accent} 14%, transparent)`, color: accent }}>
                <Icon name={t.icon} size={18} />
              </span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>{t.label}</div>
                <div style={{ fontSize: 11.5, color: 'var(--ink-3)' }}>{t.desc}</div>
              </div>
              <Icon name="arrowRight" size={15} style={{ color: 'var(--ink-3)' }} />
            </button>
          ))}
        </div>
      </Card>

      {/* Today's Tasks */}
      <MarketingTaskList tasks={tasks} onComplete={handleCompleteTask} />

      {/* AI Recommendations */}
      {recommendations.length > 0 && (
        <RecommendationCard recommendations={recommendations} onDismiss={handleDismissRecommendation} />
      )}

      {/* Upcoming sends */}
      <Card title="Upcoming sends" sub="Scheduled posters → this client's WhatsApp" right={<button className="btn btn-ghost btn-sm" onClick={() => navigate('/schedule')}>Schedule<Icon name="arrowRight" size={14} /></button>}>
        <AsyncBoundary state={schedule} empty={(s) => s.upcoming.length === 0} emptyLabel="No upcoming sends. Generate a sheet concept that has a date.">
          {(s) => (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {s.upcoming.map((u: PosterSetDTO, i: number) => {
                const c = posterAsPresentation(u);
                return (
                  <div key={u.id} style={{ display: 'flex', alignItems: 'center', gap: 13, padding: '11px 0', borderTop: i ? '1px solid var(--line)' : 'none' }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.headline.replace('\n', ' ')}</div>
                      <div style={{ fontSize: 12, color: 'var(--ink-3)', fontFamily: 'var(--font-mono)' }}>{fmtDateTime((typeof (u.nextFireAt ?? u.scheduledFor) === 'string' ? (u.nextFireAt ?? u.scheduledFor) : String(u.nextFireAt ?? u.scheduledFor)) as any)} · {u.frequency}</div>
                    </div>
                    <StatusPill status={u.status} />
                    <button className="btn btn-ghost btn-sm" disabled={!u.posters[0]} onClick={async () => { await api.sendNow(cid, u.posters[0].id); toast('Queued for dispatch'); }}><Icon name="send" size={13} />Send now</button>
                  </div>
                );
              })}
            </div>
          )}
        </AsyncBoundary>
      </Card>

      {/* Recent activity */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px,1fr))', gap: 'var(--gap)' }}>
        <Card title="Recent sends" sub="Latest WhatsApp dispatches" right={<button className="btn btn-ghost btn-sm" onClick={() => navigate('/logs')}>Logs<Icon name="arrowRight" size={14} /></button>}>
          <AsyncBoundary state={sendLogs} empty={(l) => l.length === 0} emptyLabel="No sends yet.">
            {(list: SendLogDTO[]) => (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {list.slice(0, 6).map((l, i) => (
                  <div key={l.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderTop: i ? '1px solid var(--line)' : 'none' }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, fontFamily: 'var(--font-mono)' }}>{l.phone}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-3)' }}>{l.format} · {fmtDateTime(l.createdAt)}</div>
                    </div>
                    <StatusPill status={l.status} />
                  </div>
                ))}
              </div>
            )}
          </AsyncBoundary>
        </Card>

        <Card title="Recent syncs" sub="Latest Google Sheet pulls">
          <AsyncBoundary state={syncLogs} empty={(l) => l.length === 0} emptyLabel="No syncs yet.">
            {(list: SyncLogDTO[]) => (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {list.slice(0, 6).map((l, i) => (
                  <div key={l.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderTop: i ? '1px solid var(--line)' : 'none' }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>+{l.added} · ~{l.updated} · ⤳{l.skipped}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-3)', fontFamily: 'var(--font-mono)' }}>{fmtDateTime(l.createdAt)}{l.error ? ` · ${l.error}` : ''}</div>
                    </div>
                    <StatusPill status={l.status} />
                  </div>
                ))}
              </div>
            )}
          </AsyncBoundary>
        </Card>
      </div>
    </Page>
  );
}
