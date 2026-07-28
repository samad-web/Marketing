/* ===== Posters — generated poster sets (Sheet → Generate output). View,
   download, and send. Images render from the local cache. ===== */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { Page, PageHead, Toolbar, SearchBox, Segmented, StatusPill } from '../components/ui';
import { PageHeader, Breadcrumb } from '../components/Navigation';
import { AsyncBoundary, Empty } from '../components/Async';
import { EmptyState } from '../components/EmptyState';
import { SkeletonCard } from '../components/Skeleton';
import { useApp } from '../lib/appContext';
import { useAsync } from '../lib/useAsync';
import { api, cacheUrl, posterDownloadUrl, setZipUrl, saveBlob, type PosterDTO } from '../lib/api';
import { campaignFromSet } from '../lib/data';

function PosterImg({ poster }: { poster: PosterDTO }) {
  return (
    <img src={cacheUrl(poster.id)} alt={poster.fileName} loading="lazy"
      style={{ width: '100%', height: 150, objectFit: 'cover', display: 'block', background: 'var(--paper-2)' }}
      onError={(e) => { (e.currentTarget.style.opacity = '0.15'); }} />
  );
}

export default function PostersView() {
  const { client, toast } = useApp();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [sel, setSel] = useState<Record<string, boolean>>({});
  const sets = useAsync(() => api.posters(client!.id, status), [client?.id, status], { key: `posters:${client?.id}:${status}` });

  if (!client) {
    return (
      <Page>
        <PageHeader title="Posters" description="No client selected" />
        <EmptyState
          icon="users"
          title="No client selected"
          description="Pick a client from the Clients Hub to view its poster library."
          primaryAction={{
            label: 'Go to Clients',
            icon: 'users',
            onClick: () => navigate('/admin'),
          }}
        />
      </Page>
    );
  }
  const selCount = Object.values(sel).filter(Boolean).length;
  const toggle = (k: string) => setSel((s) => ({ ...s, [k]: !s[k] }));

  const downloadSelected = async () => {
    const posterIds = Object.entries(sel).filter(([, v]) => v).map(([k]) => k);
    if (!posterIds.length) return;
    toast(`Building ZIP with ${posterIds.length} posters…`, { type: 'info' });
    try {
      const blob = await api.bulkDownload(client.id, posterIds);
      saveBlob(blob, `posters-${posterIds.length}.zip`);
      toast(`Successfully downloaded ${posterIds.length} posters`, { type: 'success' });
    } catch { toast('Failed to download posters. Please try again.', { type: 'error' }); }
  };

  const exportCSV = () => {
    const posterIds = Object.entries(sel).filter(([, v]) => v).map(([k]) => k);
    if (!posterIds.length) return;
    const rows = sets.data?.flatMap(s =>
      s.posters
        .filter((p: PosterDTO) => posterIds.includes(p.id))
        .map((p: PosterDTO) => [s.id, campaignFromSet(s).headline, p.formatId, p.width, p.height, p.status, new Date(s.createdAt).toLocaleDateString()])
    ) || [];
    const csv = [['Set ID', 'Headline', 'Format', 'Width', 'Height', 'Status', 'Created'], ...rows]
      .map((r: any[]) => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    saveBlob(blob, `posters-${posterIds.length}.csv`);
    toast(`Exported ${posterIds.length} posters to CSV`, { type: 'success' });
  };

  // Duplicate and Archive features coming in future release
  // Disabled for now

  return (
    <Page>
      <Breadcrumb />
      <PageHeader
        title="Posters"
        description="Generated from your sheet concepts"
        secondaryAction={{
          label: 'Refresh',
          icon: 'refresh',
          onClick: () => sets.refetch(),
        }}
      />

      <Toolbar>
        <SearchBox value={q} onChange={setQ} placeholder="Search sets…" />
        <Segmented value={status} onChange={setStatus} options={['all', 'sent', 'queued', 'pending', 'failed']} />
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
          {selCount > 0 && <>
            <span style={{ fontSize: 13, color: 'var(--ink-2)', fontWeight: 600 }}>{selCount} selected</span>
            <button className="btn btn-ghost btn-sm" onClick={() => setSel({})}>Clear</button>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn btn-ghost btn-sm" disabled title="Duplicate (coming soon)"><Icon name="copy" size={14} />Duplicate</button>
              <button className="btn btn-ghost btn-sm" onClick={exportCSV} title="Export as CSV"><Icon name="download" size={14} />CSV</button>
              <button className="btn btn-pop btn-sm" onClick={downloadSelected}><Icon name="download" size={14} />ZIP</button>
              <button className="btn btn-ghost btn-sm" disabled title="Archive (coming soon)"><Icon name="archive" size={14} />Archive</button>
            </div>
          </>}
        </div>
      </Toolbar>

      <AsyncBoundary state={sets} skeleton={<SkeletonCard count={4} />}>
        {(allSets) => {
          if (allSets.length === 0) {
            return (
              <EmptyState
                icon="images"
                title="No posters generated yet"
                description="Create concepts in the Sheet tab, then generate posters from a template. Posters will appear here."
                primaryAction={{
                  label: 'Go to Generate',
                  icon: 'sparkles',
                  onClick: () => navigate('/generate'),
                }}
                secondaryAction={{
                  label: 'View Guide',
                  icon: 'help-circle',
                  onClick: () => navigate('/'),
                }}
              />
            );
          }

          const filtered = allSets.filter((s) => {
            const c = campaignFromSet(s);
            return !q || c.headline.toLowerCase().includes(q.toLowerCase()) || s.id.toLowerCase().includes(q.toLowerCase());
          });
          if (!filtered.length) {
            return (
              <EmptyState
                icon="search"
                title="No posters match"
                description="Try adjusting your search term or filters to find what you're looking for."
                primaryAction={{
                  label: 'Clear Filters',
                  onClick: () => { setQ(''); setStatus('all'); },
                }}
              />
            );
          }
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
              {filtered.map((s) => {
                const c = campaignFromSet(s);
                const setAllSelected = s.posters.length > 0 && s.posters.every((p: PosterDTO) => sel[p.id]);
                return (
                  <div key={s.id} className="card" style={{ padding: 16 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 11, marginBottom: 14, flexWrap: 'wrap' }}>
                      <button onClick={() => { const next = { ...sel }; s.posters.forEach((p: PosterDTO) => (next[p.id] = !setAllSelected)); setSel(next); }} title="Select all in set"
                        style={{ width: 20, height: 20, borderRadius: 6, border: `1.5px solid ${setAllSelected ? 'var(--brand)' : 'var(--line-2)'}`, background: setAllSelected ? 'var(--brand)' : 'transparent', display: 'grid', placeItems: 'center', flex: 'none' }}>
                        {setAllSelected && <Icon name="check" size={12} style={{ color: '#fff' }} sw={2.8} />}
                      </button>
                      <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 16 }}>{c.headline.replace('\n', ' ')}</span>
                      <StatusPill status={s.status} />
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: 'var(--ink-3)' }}>{s.posters.length} formats · {s.frequency}</span>
                      <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
                        {(s.status === 'failed' || s.status === 'sent') && (
                          <button className="btn btn-ghost btn-sm" onClick={async () => { await api.resetSchedule(client.id, s.id); sets.refetch(); toast('Schedule status reset to pending', { type: 'success' }); }}>
                            <Icon name="refresh" size={13} />Retry schedule
                          </button>
                        )}
                        {s.status !== 'sent' && s.posters[0] && <button className="btn btn-ghost btn-sm" onClick={async () => { await api.sendNow(client.id, s.posters[0].id); toast('Poster queued for WhatsApp dispatch', { type: 'success' }); }}><Icon name="send" size={13} />Send now</button>}
                        <a className="btn btn-primary btn-sm" href={setZipUrl(client.id, s.id)}><Icon name="download" size={14} />ZIP</a>
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 12 }}>
                      {s.posters.map((p: PosterDTO) => {
                        const on = !!sel[p.id];
                        return (
                          <div key={p.id} className="poster-tile" style={{ position: 'relative' }}>
                            <div style={{ position: 'relative', borderRadius: 11, overflow: 'hidden', border: `1.5px solid ${on ? 'var(--brand)' : 'var(--line)'}`, background: 'var(--paper-2)' }}>
                              <PosterImg poster={p} />
                              <button onClick={() => toggle(p.id)} style={{ position: 'absolute', top: 7, left: 7, width: 20, height: 20, borderRadius: 6, border: `1.5px solid ${on ? 'var(--brand)' : 'rgba(255,255,255,.8)'}`, background: on ? 'var(--brand)' : 'rgba(0,0,0,.25)', display: 'grid', placeItems: 'center', backdropFilter: 'blur(3px)' }}>
                                {on && <Icon name="check" size={12} style={{ color: '#fff' }} sw={2.8} />}
                              </button>
                              {p.formatId === 'whatsapp-status' && <span className="pill" style={{ position: 'absolute', top: 7, right: 7, background: 'var(--ok)', color: '#fff', fontSize: 9.5, height: 18 }}>WA</span>}
                              <div className="tile-actions" style={{ position: 'absolute', inset: 0, top: 'auto', display: 'flex', gap: 6, padding: 8, background: 'linear-gradient(transparent, rgba(0,0,0,.55))', opacity: 0, transition: 'opacity .15s' }}>
                                <a className="btn btn-sm" href={posterDownloadUrl(p.id)} style={{ background: '#fff', color: '#1a151e', flex: 1, height: 30 }}><Icon name="download" size={13} />PNG</a>
                                {p.driveViewUrl && <a className="btn btn-sm" href={p.driveViewUrl} target="_blank" rel="noreferrer" style={{ background: 'rgba(255,255,255,.9)', color: '#1a151e', height: 30 }} title="Open in Drive"><Icon name="drive" size={13} /></a>}
                              </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'baseline', gap: 5, marginTop: 7 }}>
                              <span style={{ fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' }}>{p.formatId}</span>
                              <span style={{ marginLeft: 'auto', fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--ink-3)' }}>{p.width}×{p.height}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
            );
        }}
      </AsyncBoundary>
    </Page>
  );
}
