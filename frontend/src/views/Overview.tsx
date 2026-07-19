/* ===== Dashboard — overall stats + the hub to open each client. ===== */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { Page, PageHead, Kpi, Card, StatusPill } from '../components/ui';
import { PageHeader, Breadcrumb } from '../components/Navigation';
import { AsyncBoundary, Empty } from '../components/Async';
import { EmptyState } from '../components/EmptyState';
import { SkeletonText } from '../components/Skeleton';
import { NewClientModal } from '../components/NewClientModal';
import { useApp } from '../lib/appContext';
import { useAsync } from '../lib/useAsync';
import { Api, type PosterSetDTO } from '../lib/api';
import { campaignFromSet, clientColor } from '../lib/data';

function fmtDateTime(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}
const qsum = (q?: Record<string, number>) => (q ? (q.waiting ?? 0) + (q.active ?? 0) + (q.delayed ?? 0) : 0);

export default function OverviewView() {
  const { client, clients, setClient, toast, user } = useApp();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const stats = useAsync(() => Api.stats(), [], { key: 'stats' });
  const overview = useAsync(() => Api.overview(client!.id), [client?.id], { key: `overview:${client?.id}` });
  const schedule = useAsync(() => Api.getSchedule(client!.id), [client?.id], { key: `schedule:${client?.id}` });

  const open = (id: string) => {
    const c = clients.find((x) => x.id === id);
    if (c) { setClient(c); navigate('/sheet'); }
  };

  return (
    <Page>
      <Breadcrumb />
      <PageHeader
        title="Dashboard"
        description="Every client in one place — open one to plan, generate, and send"
        action={user?.role === 'Admin' ? {
          label: 'New client',
          icon: 'plus',
          onClick: () => setCreating(true),
        } : undefined}
        secondaryAction={{
          label: 'Refresh',
          icon: 'refresh',
          onClick: () => { stats.refetch(); overview.refetch(); schedule.refetch(); },
        }}
      />

      {/* overall KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--gap)' }}>
        <Kpi label="Clients" value={clients.length} accent="#1D4ED8" />
        <AsyncBoundary state={overview} skeleton={<div style={{ background: 'var(--background-secondary)', borderRadius: 'var(--radius-md)', height: 80 }} />}>
          {(o) => <Kpi label={`${client?.name ?? 'Client'} · poster sets`} value={o.setCount} />}
        </AsyncBoundary>
        <AsyncBoundary state={stats} skeleton={<div style={{ background: 'var(--background-secondary)', borderRadius: 'var(--radius-md)', height: 80 }} />}>
          {(s) => <Kpi label="Generating" value={qsum(s.queue?.generate)} accent="var(--queued)" />}
        </AsyncBoundary>
        <AsyncBoundary state={stats} skeleton={<div style={{ background: 'var(--background-secondary)', borderRadius: 'var(--radius-md)', height: 80 }} />}>
          {(s) => <Kpi label="Sending queue" value={qsum(s.queue?.dispatch)} accent="var(--brand)" />}
        </AsyncBoundary>
      </div>

      {/* clients hub */}
      <Card title="Clients" sub="Posters are sent to each client's WhatsApp number">
        {clients.length === 0 ? (
          <EmptyState
            icon="briefcase"
            title="No clients yet"
            description="Start by creating your first client. You will manage their content, scheduling, and WhatsApp sends from here."
            primaryAction={{
              label: 'Create Client',
              icon: 'plus',
              onClick: () => setCreating(true),
            }}
          />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
            {clients.map((cl) => (
              <div key={cl.id} className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10, border: cl.id === client?.id ? '1.5px solid var(--brand)' : '1px solid var(--line)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                  <div className="client-avatar" style={{ background: clientColor(cl.slug), width: 38, height: 38, fontSize: 16, borderRadius: 11 }}>{cl.name[0]}</div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: 14.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{cl.name}</div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: cl.phone ? 'var(--ink-2)' : 'var(--err)' }}>
                      {cl.phone || 'no number — add in Settings'}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 7, fontSize: 11.5, color: 'var(--ink-3)', flexWrap: 'wrap' }}>
                  <span className="pill" style={{ background: 'var(--surface-2)' }}>{cl.sheetId ? 'Sheet ✓' : 'No sheet'}</span>
                  <span className="pill" style={{ background: 'var(--surface-2)' }}>{cl.driveFolderId ? 'Drive ✓' : 'No Drive'}</span>
                  <span className="pill" style={{ background: 'var(--surface-2)' }}>{cl.timezone}</span>
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 2 }}>
                  <button className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={() => open(cl.id)}><Icon name="arrowRight" size={14} />Open</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => { setClient(cl); navigate('/settings'); }} title="Settings"><Icon name="cog" size={14} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* selected client's upcoming sends */}
      {client && (
        <Card title={`Upcoming sends · ${client.name}`} sub="Scheduled posters → this client's WhatsApp" right={<button className="btn btn-ghost btn-sm" onClick={() => navigate('/schedule')}>Schedule<Icon name="arrowRight" size={14} /></button>}>
          <AsyncBoundary
            state={schedule}
            empty={(s) => s.upcoming.length === 0}
            emptyLabel="No upcoming sends. Generate a sheet concept that has a date."
            skeleton={<SkeletonText count={3} />}
          >
            {(s) => (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {s.upcoming.map((u: PosterSetDTO, i: number) => {
                  const c = campaignFromSet(u);
                  return (
                    <div key={u.id} style={{ display: 'flex', alignItems: 'center', gap: 13, padding: '11px 0', borderTop: i ? '1px solid var(--line)' : 'none' }}>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontWeight: 600, fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.headline.replace('\n', ' ')}</div>
                        <div style={{ fontSize: 12, color: 'var(--ink-3)', fontFamily: 'var(--font-mono)' }}>{fmtDateTime(u.nextFireAt ?? u.scheduledFor)} · {u.frequency}</div>
                      </div>
                      <StatusPill status={u.status} />
                      <button className="btn btn-ghost btn-sm" disabled={!u.posters[0]} onClick={async () => { await Api.sendNow(client.id, u.posters[0].id); toast('Poster queued for WhatsApp dispatch', { type: 'success' }); }}><Icon name="send" size={13} />Send now</button>
                    </div>
                  );
                })}
              </div>
            )}
          </AsyncBoundary>
        </Card>
      )}

      {creating && <NewClientModal onClose={() => setCreating(false)} onCreated={(m) => { setCreating(false); toast(m, { type: 'success' }); }} />}
    </Page>
  );
}
