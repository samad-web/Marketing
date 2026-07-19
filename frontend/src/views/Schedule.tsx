/* ===== Schedule — when generated poster sets fire to WhatsApp. Schedule is
   seeded from the sheet on generate; adjust it here. ===== */
import { useState } from 'react';
import { Icon } from '../components/Icon';
import { Page, PageHead, Card, StatusPill } from '../components/ui';
import { PageHeader, Breadcrumb } from '../components/Navigation';
import { AsyncBoundary, Empty } from '../components/Async';
import { EmptyState } from '../components/EmptyState';
import { SkeletonText } from '../components/Skeleton';
import { useApp } from '../lib/appContext';
import { useAsync, extractError } from '../lib/useAsync';
import { Api, type PosterSetDTO, type Frequency } from '../lib/api';
import { campaignFromSet } from '../lib/data';

const FREQS: Frequency[] = ['once', 'daily', 'weekly', 'monthly', 'yearly'];
const field: React.CSSProperties = { width: '100%', height: 40, padding: '0 12px', borderRadius: 10, border: '1px solid var(--line-2)', background: 'var(--surface)', color: 'var(--ink)', fontSize: 13.5, outline: 'none' };
const lbl: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6 };

function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function EditModal({ set, clientId, onClose, onDone }: {
  set: PosterSetDTO; clientId: string; onClose: () => void; onDone: (m: string) => void;
}) {
  const [when, setWhen] = useState(toLocalInput(set.nextFireAt ?? set.scheduledFor));
  const [frequency, setFrequency] = useState<Frequency>(set.frequency);
  const [caption, setCaption] = useState(set.caption ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const save = async () => {
    setBusy(true); setErr('');
    try {
      await Api.updateSetSchedule(clientId, set.id, {
        scheduledFor: when ? new Date(when).toISOString() : undefined,
        frequency,
        caption: caption || null,
      });
      onDone('Schedule updated');
    } catch (e) { setErr(extractError(e)); } finally { setBusy(false); }
  };

  const c = campaignFromSet(set);
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,.45)', display: 'grid', placeItems: 'center', padding: 20 }}>
      <div onClick={(e) => e.stopPropagation()} className="card rise" style={{ width: 460, maxWidth: '100%', padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Icon name="calendar" size={18} style={{ color: 'var(--brand)' }} />
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 17, flex: 1 }}>Schedule — {c.headline.replace('\n', ' ')}</div>
          <button className="icon-btn" onClick={onClose}><Icon name="x" size={16} /></button>
        </div>
        <label><div style={lbl}>Send at</div><input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} style={field} /></label>
        <label><div style={lbl}>Frequency</div>
          <select value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)} style={field}>
            {FREQS.map((f) => <option key={f} value={f}>{f[0].toUpperCase() + f.slice(1)}</option>)}
          </select>
        </label>
        <label><div style={lbl}>Caption</div><textarea value={caption} onChange={(e) => setCaption(e.target.value)} rows={2} style={{ ...field, height: 'auto', padding: '9px 12px', resize: 'vertical' }} /></label>
        {err && <div style={{ fontSize: 12.5, color: 'var(--err)' }}>{err}</div>}
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy} onClick={save}><Icon name="check" size={15} />{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </div>
    </div>
  );
}

export default function ScheduleView() {
  const { client, toast } = useApp();
  const schedule = useAsync(() => Api.getSchedule(client!.id), [client?.id], { key: `schedule:${client?.id}` });
  const [edit, setEdit] = useState<PosterSetDTO | null>(null);
  if (!client) return <Empty label="Create a client to get started." />;

  return (
    <Page>
      <Breadcrumb />
      <PageHeader
        title="Schedule"
        description="Upcoming WhatsApp sends — seeded from the sheet, adjustable here"
        secondaryAction={{
          label: 'Refresh',
          icon: 'refresh',
          onClick: () => schedule.refetch(),
        }}
      />

      <Card title="Timezone" sub="Send times are interpreted in this timezone">
        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 22 }}>{client.timezone}</div>
      </Card>

      <Card title="Upcoming fires" sub="Cron checks every minute · idempotent per occurrence">
        <AsyncBoundary
          state={schedule}
          empty={(s) => s.upcoming.length === 0}
          skeleton={<SkeletonText count={4} />}
        >
          {(s) => {
            if (s.upcoming.length === 0) {
              return (
                <EmptyState
                  icon="calendar"
                  title="Nothing scheduled"
                  description="Generate concepts in the Sheet tab and set dates to schedule WhatsApp sends. Scheduled content will appear here."
                  primaryAction={{
                    label: 'Go to Sheet',
                    onClick: () => null,
                  }}
                />
              );
            }
            return (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {s.upcoming.map((u, i) => {
                const c = campaignFromSet(u);
                const when = u.nextFireAt ?? u.scheduledFor;
                return (
                  <div key={u.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 0', borderTop: i ? '1px solid var(--line)' : 'none' }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.headline.replace('\n', ' ')}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-3)', fontFamily: 'var(--font-mono)' }}>
                        {when ? new Date(when).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'} · {u.frequency}
                      </div>
                    </div>
                    <StatusPill status={u.status} />
                    <button className="btn btn-ghost btn-sm" onClick={() => setEdit(u)}><Icon name="cog" size={13} />Adjust</button>
                    {u.posters[0] && <button className="btn btn-ghost btn-sm" title="Send now" onClick={async () => { await Api.sendNow(client.id, u.posters[0].id); toast('Poster queued for WhatsApp dispatch', { type: 'success' }); }}><Icon name="send" size={13} /></button>}
                  </div>
                );
              })}
            </div>
            );
          }}
        </AsyncBoundary>
      </Card>

      {edit && (
        <EditModal set={edit} clientId={client.id}
          onClose={() => setEdit(null)}
          onDone={(m) => { setEdit(null); toast(m, { type: 'success' }); schedule.refetch(); }} />
      )}
    </Page>
  );
}
