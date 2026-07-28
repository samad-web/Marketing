import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { Page, Card, STATUS_META } from '../components/ui';
import { PageHeader, Breadcrumb } from '../components/Navigation';
import { AsyncBoundary, Empty } from '../components/Async';
import { NewClientModal } from '../components/NewClientModal';
import { EnhancedClientCard } from '../components/ai/EnhancedClientCard';
import { useApp } from '../lib/appContext';
import { useAsync } from '../lib/useAsync';
import { api } from '../lib/api';
import { clientColor } from '../lib/data';

export function AdminView() {
  const { toast, user, clients, setClient } = useApp();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);

  const openClient = (id: string) => {
    const c = clients.find((x) => x.id === id);
    if (c) { setClient(c); navigate(`/clients/${id}/dashboard`); }
  };

  return (
    <Page>
      <Breadcrumb />
      <PageHeader
        title="Clients"
        description="Manage all clients, integrations, and settings"
      />

      <Card title="Clients" sub="Open a client to view its dashboard" right={user?.role === 'Admin' && <button className="btn btn-primary btn-sm" onClick={() => setCreating(true)}><Icon name="plus" size={14} />New client</button>}>
        {clients.length === 0 ? <Empty label='No clients yet. Use the "New client" button to add one.' /> : (
          <div className="admin-grid">
            {clients.map((cl) => (
              <EnhancedClientCard
                key={cl.id}
                clientId={cl.id}
                clientName={cl.name}
                clientSlug={cl.slug}
                onOpenClient={() => openClient(cl.id)}
              />
            ))}
          </div>
        )}
      </Card>

      {creating && <NewClientModal onClose={() => setCreating(false)} onCreated={(m) => { setCreating(false); toast(m); }} />}
    </Page>
  );
}

export function HealthView() {
  const health = useAsync(() => api.health(), [], { key: 'health' });
  const stats = useAsync(() => api.stats(), [], { key: 'stats' });

  return (
    <Page>
      <Breadcrumb />
      <AsyncBoundary state={health}>
        {(h) => (
          <PageHeader
            title="System health"
            description="Live infrastructure & queue monitors"
            status={{
              label: h.status === 'ok' ? 'Operational' : 'Degraded',
              type: h.status === 'ok' ? 'success' : 'error',
            }}
          />
        )}
      </AsyncBoundary>

      <AsyncBoundary state={health}>
        {(h) => (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px,1fr))', gap: 'var(--gap)' }}>
            {Object.entries(h.checks).map(([name, st]) => {
              const ok = st === 'up';
              const m = STATUS_META[ok ? 'up' : 'error'];
              return (
                <div key={name} className="card" style={{ padding: 15, display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 11, background: `color-mix(in oklab, ${m.c} 14%, transparent)`, color: m.c, display: 'grid', placeItems: 'center', flex: 'none' }}>
                    <span style={{ width: 11, height: 11, borderRadius: '50%', background: m.c, boxShadow: `0 0 0 4px color-mix(in oklab, ${m.c} 25%, transparent)` }} />
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600, textTransform: 'capitalize' }}>{name}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-3)' }}>{ok ? 'Operational' : 'Unreachable'}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </AsyncBoundary>

      <Card title="Queue depth" sub="BullMQ job counts">
        <AsyncBoundary state={stats}>
          {(s) => (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 'var(--gap)' }}>
              {(['generate', 'dispatch'] as const).map((qn) => (
                <div key={qn}>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--ink-3)', marginBottom: 8 }}>{qn} queue</div>
                  {Object.entries(s.queue[qn] ?? {}).map(([k, v]) => (
                    <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '4px 0' }}>
                      <span style={{ color: 'var(--ink-3)', textTransform: 'capitalize' }}>{k}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{String(v)}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </AsyncBoundary>
      </Card>
    </Page>
  );
}
