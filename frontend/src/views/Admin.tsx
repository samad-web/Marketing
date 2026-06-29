import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { Page, PageHead, Card, Toggle, Avatar, STATUS_META, thS, tdS } from '../components/ui';
import { AsyncBoundary, Empty } from '../components/Async';
import { NewClientModal } from '../components/NewClientModal';
import { useApp } from '../lib/appContext';
import { useAsync } from '../lib/useAsync';
import { Api } from '../lib/api';
import { clientColor, ratioLabel } from '../lib/data';

export function AdminView() {
  const { toast, user, clients, setClient } = useApp();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const users = useAsync(() => Api.users(), [], { key: 'users' });
  const formats = useAsync(() => Api.formats(), [], { key: 'formats' });

  const openClient = (id: string) => {
    const c = clients.find((x) => x.id === id);
    if (c) { setClient(c); navigate('/dashboard'); }
  };

  return (
    <Page>
      <PageHead title="Global admin" sub="Clients, org-wide users and format presets" actions={<button className="btn btn-primary" onClick={() => toast('Invite teammate by email')}><Icon name="plus" size={16} />Invite user</button>} />

      <Card title="Clients" sub="Open a client to view its dashboard" right={user?.role === 'Admin' && <button className="btn btn-primary btn-sm" onClick={() => setCreating(true)}><Icon name="plus" size={14} />New client</button>}>
        {clients.length === 0 ? <Empty label="No clients yet. Use the “New client” button to add one." /> : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
            {clients.map((cl) => (
              <button key={cl.id} className="card" onClick={() => openClient(cl.id)}
                style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10, textAlign: 'left', cursor: 'pointer', background: 'var(--surface)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 11, width: '100%' }}>
                  <div className="client-avatar" style={{ background: clientColor(cl.slug), width: 38, height: 38, fontSize: 16, borderRadius: 11 }}>{cl.name[0]}</div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: 14.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{cl.name}</div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: cl.phone ? 'var(--ink-2)' : 'var(--err)' }}>{cl.phone || 'no number'}</div>
                  </div>
                  <Icon name="arrowRight" size={16} style={{ color: 'var(--ink-3)', flex: 'none' }} />
                </div>
                <div style={{ display: 'flex', gap: 7, fontSize: 11.5, color: 'var(--ink-3)', flexWrap: 'wrap' }}>
                  <span className="pill" style={{ background: 'var(--surface-2)' }}>{cl.sheetId ? 'Sheet ✓' : 'No sheet'}</span>
                  <span className="pill" style={{ background: 'var(--surface-2)' }}>{cl.driveFolderId ? 'Drive ✓' : 'No Drive'}</span>
                  <span className="pill" style={{ background: 'var(--surface-2)' }}>{cl.timezone}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </Card>

      <Card title="Team">
        <AsyncBoundary state={users} empty={(u) => u.length === 0} emptyLabel="No users yet.">
          {(list) => (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}>
              <thead><tr style={{ textAlign: 'left' }}>{['User', 'Role', 'Clients', 'Last active'].map((h, i) => <th key={i} style={thS()}>{h}</th>)}</tr></thead>
              <tbody>
                {list.map((u) => (
                  <tr key={u.id} style={{ borderTop: '1px solid var(--line)' }}>
                    <td style={tdS()}><div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Avatar name={u.name} color={clientColor(u.email)} size={32} /><div><div style={{ fontWeight: 600 }}>{u.name}</div><div style={{ fontSize: 12, color: 'var(--ink-3)', fontFamily: 'var(--font-mono)' }}>{u.email}</div></div></div></td>
                    <td style={tdS()}><span className="pill" style={{ background: u.role === 'Admin' ? 'color-mix(in oklab,var(--brand) 14%,transparent)' : 'var(--surface-2)', color: u.role === 'Admin' ? 'var(--brand-ink)' : 'var(--ink-2)' }}>{u.role}</span></td>
                    <td style={{ ...tdS(), color: 'var(--ink-2)', fontSize: 12.5 }}>{u.clientIds.length === 0 ? 'All' : `${u.clientIds.length} client(s)`}</td>
                    <td style={{ ...tdS(), color: 'var(--ink-3)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>{u.lastActiveAt ? new Date(u.lastActiveAt).toLocaleDateString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </AsyncBoundary>
      </Card>

      <Card title="Social format presets" sub="Shared across all clients · add new without code">
        <AsyncBoundary state={formats} empty={(f) => f.length === 0} emptyLabel="No formats configured.">
          {(list) => (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px,1fr))', gap: 10 }}>
              {list.map((f) => (
                <div key={f.id} style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '10px 12px', borderRadius: 11, border: '1px solid var(--line)', background: 'var(--surface-2)' }}>
                  <div style={{ width: 34, height: 34, display: 'grid', placeItems: 'center', flex: 'none' }}>
                    <div style={{ width: Math.min(30, 30 * f.width / Math.max(f.width, f.height)), height: Math.min(30, 30 * f.height / Math.max(f.width, f.height)), borderRadius: 3, background: 'var(--brand)' }} />
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.name}</div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, color: 'var(--ink-3)' }}>{f.width}×{f.height} · {ratioLabel(f.width, f.height)}</div>
                  </div>
                  <Toggle on={f.isDefault} onClick={async () => { await Api.updateFormat(f.id, { isDefault: !f.isDefault }); formats.refetch(); }} />
                </div>
              ))}
            </div>
          )}
        </AsyncBoundary>
      </Card>

      {creating && <NewClientModal onClose={() => setCreating(false)} onCreated={(m) => { setCreating(false); toast(m); }} />}
    </Page>
  );
}

export function HealthView() {
  const health = useAsync(() => Api.health(), [], { key: 'health' });
  const stats = useAsync(() => Api.stats(), [], { key: 'stats' });

  return (
    <Page>
      <PageHead title="System health" sub="Live infrastructure & queue monitors" actions={
        <AsyncBoundary state={health}>
          {(h) => (
            <span className="pill" style={{ background: `color-mix(in oklab, ${h.status === 'ok' ? 'var(--ok)' : 'var(--err)'} 14%, transparent)`, color: h.status === 'ok' ? 'var(--ok)' : 'var(--err)', height: 32, fontSize: 12.5 }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: h.status === 'ok' ? 'var(--ok)' : 'var(--err)' }} />{h.status === 'ok' ? 'All systems operational' : 'Degraded'}
            </span>
          )}
        </AsyncBoundary>
      } />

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
                      <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>{v}</span>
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
