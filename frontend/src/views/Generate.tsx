/* ===== Generate flow -- config + server preview + real BullMQ run via SSE ===== */
import { useState, useEffect, useRef, type ReactNode, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { TemplatePicker, FormatGrid } from '../components/FormatGrid';
import { AsyncBoundary, Empty, Loading, ErrorState } from '../components/Async';
import { EmptyState } from '../components/EmptyState';
import { MultiPlatformPanel } from '../components/MultiPlatformPanel';
import { Page } from '../components/ui';
import { PageHeader } from '../components/Navigation';
import { useApp } from '../lib/appContext';
import { useAsync, extractError } from '../lib/useAsync';
import { Api, subscribeProgress, type PreviewItem, type Frequency, type SocialFormatDTO, type TemplateDTO } from '../lib/api';

type Mode = 'config' | 'generating' | 'done';
interface LogLine { kind: 'ok' | 'set' | 'dim' | 'err'; msg: string; }
interface Progress { done: number; total: number; sets: number; setsDone: number; log: LogLine[]; current?: string; }

function Spinner({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" style={{ animation: 'spin .8s linear infinite' }}>
    <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="3" strokeOpacity=".22" />
    <path d="M12 3a9 9 0 0 1 9 9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>;
}

function SectionHead({ n, title, hint, right }: { n: string; title: string; hint?: string; right?: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
      <span style={{ width: 22, height: 22, borderRadius: 7, background: 'var(--ink)', color: 'var(--paper)', fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 700, display: 'grid', placeItems: 'center', flex: 'none' }}>{n}</span>
      <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 15, letterSpacing: '-.01em' }}>{title}</span>
      {hint && <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>{hint}</span>}
      {right && <div style={{ marginLeft: 'auto' }}>{right}</div>}
    </div>
  );
}
const inputStyle = (kind?: 'textarea' | 'select'): CSSProperties => ({
  width: '100%', background: 'var(--surface)', border: '1px solid var(--line-2)', borderRadius: 10,
  padding: kind === 'textarea' ? '10px 12px' : '0 12px', height: kind === 'textarea' ? 'auto' : 40,
  fontSize: 13.5, color: 'var(--ink)', resize: 'vertical', appearance: 'none', outline: 'none', fontFamily: 'var(--font-ui)',
});

export default function GenerateView() {
  const { client, toast } = useApp();
  const navigate = useNavigate();
  const templates = useAsync(() => Api.templates(client!.id), [client?.id], { key: `templates:${client?.id}` });
  const formats = useAsync(() => Api.formats(), [], { key: 'formats' });

  if (!client) return <Empty label="Create a client to get started." />;
  if (templates.loading || formats.loading) return <Loading />;
  if (templates.error) return <ErrorState message={templates.error} onRetry={templates.refetch} />;
  if (formats.error) return <ErrorState message={formats.error} onRetry={formats.refetch} />;
  if (!templates.data?.length) {
    return (
      <EmptyState
        icon="layout"
        title="No templates available"
        description="Create a template first with your poster layout and layers. Templates define how your content will be rendered across different formats."
        primaryAction={{
          label: 'Create Template',
          icon: 'plus',
          onClick: () => navigate('/templates'),
        }}
      />
    );
  }

  return <GenerateInner clientId={client.id} templates={templates.data} formats={formats.data ?? []} toast={toast} navigate={navigate} />;
}

function GenerateInner({ clientId, templates, formats, toast, navigate }: {
  clientId: string; templates: TemplateDTO[]; formats: SocialFormatDTO[]; toast: (m: string, opts?: any) => void; navigate: (to: string) => void;
}) {
  const fmtById = Object.fromEntries(formats.map((f) => [f.id, f]));
  const firstTemplate = templates[0];
  const defaultSel = (firstTemplate.currentVersion?.defaultFormats?.length ? firstTemplate.currentVersion.defaultFormats : formats.filter((f) => f.isDefault).map((f) => f.id))
    .filter((id) => fmtById[id]);

  const [templateId, setTemplateId] = useState(firstTemplate.id);
  const [selected, setSelected] = useState<string[]>(defaultSel);
  const [caption, setCaption] = useState('{{headline}} -- {{cta}}. Link in bio.');
  const [frequency, setFrequency] = useState<Frequency>('once');
  const [waFormat, setWaFormat] = useState(defaultSel.find((id) => fmtById[id]?.slug === 'whatsapp-status') ?? defaultSel[0] ?? '');

  const [mode, setMode] = useState<Mode>('config');
  const [previews, setPreviews] = useState<PreviewItem[] | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [progress, setProgress] = useState<Progress>({ done: 0, total: 0, sets: 0, setsDone: 0, log: [] });
  const unsubRef = useRef<(() => void) | null>(null);

  useEffect(() => () => unsubRef.current?.(), []);

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const runPreview = async () => {
    if (!selected.length) return;
    setPreviewBusy(true);
    try {
      setPreviews(await Api.preview(clientId, { templateId, formatIds: selected }));
    } catch (e) {
      toast(`Preview failed: ${extractError(e)}`, { type: 'error' });
    } finally {
      setPreviewBusy(false);
    }
  };

  const startGenerate = async () => {
    if (!selected.length) return;
    setProgress({ done: 0, total: 0, sets: 0, setsDone: 0, log: [{ kind: 'set', msg: 'Submitting job to BullMQ…' }] });
    setMode('generating');
    // subscribe BEFORE kicking off so we don't miss early events
    unsubRef.current = subscribeProgress(clientId, (raw) => {
      const e = raw as { type: string; [k: string]: unknown };
      setProgress((p) => {
        const log = p.log.slice();
        const next = { ...p, log };
        if (e.type === 'queued') log.push({ kind: 'dim', msg: `${e.rows ?? 0} rows queued · diffing source_row_hash` });
        else if (e.type === 'set-start') log.push({ kind: 'set', msg: `Set «${e.setSlug}» -- ${e.formats} formats` });
        else if (e.type === 'poster') { log.push({ kind: 'ok', msg: String(e.fileName) }); next.current = String(e.fileName); }
        else if (e.type === 'progress') { next.done = Number(e.done); next.total = Number(e.total); next.sets = Number(e.sets); next.setsDone = Number(e.setsDone); }
        else if (e.type === 'done') { next.done = Number(e.total); log.push({ kind: 'set', msg: `Complete -- ${e.total} posters across ${e.sets} sets.` }); setTimeout(() => setMode('done'), 600); }
        else if (e.type === 'error') { log.push({ kind: 'err', msg: String(e.message) }); }
        next.log = log.slice(-80);
        return next;
      });
    });
    try {
      await Api.generate(clientId, { templateId, formatIds: selected, caption, frequency, waFormatId: waFormat || undefined });
    } catch (e) {
      const errMsg = extractError(e);
      setProgress((p) => ({ ...p, log: [...p.log, { kind: 'err', msg: errMsg }] }));
      toast(`Generation error: ${errMsg}`, { type: 'error' });
    }
  };

  const reset = () => { unsubRef.current?.(); unsubRef.current = null; setMode('config'); setPreviews(null); };

  const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : (mode === 'generating' ? 4 : 0);

  /* ---------- right pane ---------- */
  let stage: ReactNode;
  if (mode === 'generating') {
    stage = (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
        <div style={{ padding: '20px 22px 16px', borderBottom: '1px solid var(--line)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <span style={{ color: 'var(--brand)' }}><Spinner size={18} /></span>
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 17 }}>Generating posters…</span>
            <span className="pill" style={{ marginLeft: 'auto', background: 'var(--brand-soft)', color: 'var(--brand-ink)' }}>BullMQ</span>
          </div>
          <div style={{ height: 10, borderRadius: 20, background: 'var(--paper-2)', overflow: 'hidden', position: 'relative' }}>
            <div style={{ position: 'absolute', inset: 0, width: pct + '%', borderRadius: 20, background: 'linear-gradient(90deg, var(--brand), color-mix(in oklab, var(--brand) 55%, var(--pop)))', transition: 'width .25s' }} />
          </div>
          <div style={{ display: 'flex', gap: 18, marginTop: 11, fontSize: 12.5, color: 'var(--ink-2)' }}>
            <span><b style={{ fontFamily: 'var(--font-mono)', color: 'var(--ink)' }}>{progress.done}/{progress.total || '--'}</b> posters</span>
            <span><b style={{ fontFamily: 'var(--font-mono)', color: 'var(--ink)' }}>{progress.setsDone}/{progress.sets || '--'}</b> sets</span>
            <span style={{ marginLeft: 'auto', fontFamily: 'var(--font-mono)', color: 'var(--ink-3)' }}>uploading to Drive</span>
          </div>
        </div>
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', background: 'var(--surface-2)' }}>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--ink-3)', padding: '18px 18px 8px' }}>SSE stream · /generate/progress</div>
          <div style={{ flex: 1, overflowY: 'auto', padding: '0 18px 18px', fontFamily: 'var(--font-mono)', fontSize: 11.5, lineHeight: 1.85 }}>
            {progress.log.map((l, i) => (
              <div key={i} style={{ color: l.kind === 'err' ? 'var(--err)' : l.kind === 'ok' ? 'var(--ink-2)' : l.kind === 'set' ? 'var(--brand-ink)' : 'var(--ink-3)', display: 'flex', gap: 7 }}>
                <span style={{ flex: 'none', color: l.kind === 'err' ? 'var(--err)' : l.kind === 'ok' ? 'var(--ok)' : l.kind === 'set' ? 'var(--brand)' : 'var(--ink-3)' }}>{l.kind === 'ok' ? '✓' : l.kind === 'set' ? '◆' : l.kind === 'err' ? '✗' : '·'}</span>
                <span>{l.msg}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  } else if (mode === 'done') {
    stage = (
      <div className="rise" style={{ height: '100%', display: 'grid', placeItems: 'center', padding: 30 }}>
        <div style={{ textAlign: 'center', maxWidth: 420 }}>
          <div style={{ width: 64, height: 64, borderRadius: 18, margin: '0 auto 18px', background: 'color-mix(in oklab, var(--ok) 16%, transparent)', color: 'var(--ok)', display: 'grid', placeItems: 'center' }}><Icon name="check" size={30} sw={2.6} /></div>
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 22 }}>Generated {progress.done} posters across {progress.sets} sets</div>
          <div style={{ fontSize: 13.5, color: 'var(--ink-3)', marginTop: 8 }}>Uploaded to Drive & cached for in-app download. WhatsApp dispatch uses the {fmtById[waFormat]?.name ?? 'selected'} render.</div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 20 }}>
            <button className="btn btn-ghost" onClick={reset}><Icon name="refresh" size={15} />New run</button>
            <button className="btn btn-primary" onClick={() => navigate('/posters')}>Open Posters<Icon name="arrowRight" size={15} /></button>
          </div>
        </div>
      </div>
    );
  } else {
    stage = (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--line)', display: 'flex', alignItems: 'center', gap: 12 }}>
          <Icon name="eye" size={17} style={{ color: 'var(--brand)' }} />
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 15 }}>Preview</span>
          <span style={{ fontSize: 12.5, color: 'var(--ink-3)' }}>one sample row per format</span>
          <button className="btn btn-ghost btn-sm" style={{ marginLeft: 'auto' }} disabled={!selected.length || previewBusy} onClick={runPreview}>
            {previewBusy ? <Spinner size={14} /> : <Icon name="eye" size={14} />}Render preview
          </button>
        </div>
        {!previews ? (
          <div style={{ flex: 1, display: 'grid', placeItems: 'center', color: 'var(--ink-3)' }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ width: 60, height: 60, borderRadius: 16, background: 'var(--surface-2)', border: '1px dashed var(--line-2)', display: 'grid', placeItems: 'center', margin: '0 auto 14px' }}><Icon name="images" size={26} /></div>
              <div style={{ fontWeight: 600, color: 'var(--ink-2)' }}>Render a preview</div>
              <div style={{ fontSize: 13, marginTop: 4 }}>Pick formats, then render a sample row at each ratio.</div>
            </div>
          </div>
        ) : (
          <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 16, alignItems: 'start' }}>
              {previews.map((p) => (
                <div key={p.formatId} className="rise" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'grid', placeItems: 'center', minHeight: 120, padding: 4, borderRadius: 12, background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
                    <img src={p.dataUrl} alt={p.slug} style={{ maxWidth: '100%', maxHeight: 280, borderRadius: 6 }} />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                    <span style={{ fontSize: 12.5, fontWeight: 600 }}>{fmtById[p.formatId]?.name ?? p.slug}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, color: 'var(--ink-3)', marginLeft: 'auto' }}>{p.width}×{p.height}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  const summaryBar = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '0 var(--pad)', height: 64, borderTop: '1px solid var(--line)', background: 'color-mix(in oklab, var(--surface) 70%, transparent)', backdropFilter: 'blur(10px)', flex: 'none' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 7 }}>
        <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 22, color: selected.length ? 'var(--brand-ink)' : 'var(--ink-3)' }}>{selected.length}</span>
        <span style={{ fontSize: 13, color: 'var(--ink-2)' }}>formats / row</span>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: 'var(--ink-3)', marginLeft: 6 }}>× new sheet rows</span>
      </div>
      <div style={{ marginLeft: 'auto', display: 'flex', gap: 10 }}>
        <button className="btn btn-ghost" disabled={!selected.length || previewBusy} onClick={runPreview}><Icon name="eye" size={16} />Preview</button>
        <button className="btn btn-primary" disabled={!selected.length} onClick={startGenerate}><Icon name="sparkles" size={16} fill />Generate posters</button>
      </div>
    </div>
  );

  return (
    <Page>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
        <PageHeader
          title="Poster Generation"
          description="Generate posters in multiple formats and optimize for different platforms"
          secondaryAction={{
            label: 'View Posters',
            icon: 'images',
            onClick: () => navigate('/posters')
          }}
        />

        {/* Legacy Generate Interface */}
        <div style={{ display: 'flex', flexDirection: 'column', height: 'auto' }}>
        <div className="config-grid" style={{ minHeight: 0 }}>
          <div style={{ overflowY: 'auto', padding: 'var(--pad)', borderRight: '1px solid var(--line)', opacity: mode === 'config' ? 1 : 0.5, pointerEvents: mode === 'config' ? 'auto' : 'none', transition: 'opacity .2s' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
              <section>
                <SectionHead n="1" title="Template" hint="base layout" />
                <TemplatePicker templates={templates} value={templateId} onChange={setTemplateId} />
              </section>
              <section>
                <SectionHead n="2" title="Social formats" right={
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button className="btn btn-ghost btn-sm" onClick={() => setSelected(formats.filter((f) => f.isDefault).map((f) => f.id))}>Defaults</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => setSelected(formats.map((f) => f.id))}>All</button>
                    {selected.length > 0 && <button className="btn btn-ghost btn-sm" onClick={() => setSelected([])}>Clear</button>}
                  </div>
                } />
                <div style={{ fontSize: 12.5, color: 'var(--ink-3)', margin: '-4px 0 12px' }}>
                  <b style={{ color: 'var(--brand-ink)' }}>{selected.length}</b> selected · each row redraws per ratio inside its safe zone
                </div>
                <FormatGrid formats={formats} selected={selected} toggle={toggle} />
              </section>
              <section>
                <SectionHead n="3" title="Overrides" hint="optional" />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <label style={{ display: 'block' }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6 }}>Caption template</div>
                    <textarea value={caption} onChange={(e) => setCaption(e.target.value)} rows={2} style={inputStyle('textarea')} />
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <label style={{ display: 'block' }}>
                      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6 }}>Frequency</div>
                      <div style={{ position: 'relative' }}>
                        <select value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)} style={inputStyle('select')}>
                          {(['once', 'daily', 'weekly', 'monthly', 'yearly'] as Frequency[]).map((f) => <option key={f} value={f}>{f[0].toUpperCase() + f.slice(1)}</option>)}
                        </select>
                        <span style={{ position: 'absolute', right: 11, top: 12, pointerEvents: 'none', color: 'var(--ink-3)' }}><Icon name="chevronDown" size={15} /></span>
                      </div>
                    </label>
                    <label style={{ display: 'block' }}>
                      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6 }}>WhatsApp send format</div>
                      <div style={{ position: 'relative' }}>
                        <select value={waFormat} onChange={(e) => setWaFormat(e.target.value)} style={inputStyle('select')}>
                          {selected.length ? selected.map((id) => <option key={id} value={id}>{fmtById[id]?.name ?? id}</option>) : <option>--</option>}
                        </select>
                        <span style={{ position: 'absolute', right: 11, top: 12, pointerEvents: 'none', color: 'var(--ink-3)' }}><Icon name="chevronDown" size={15} /></span>
                      </div>
                    </label>
                  </div>
                </div>
              </section>
            </div>
          </div>
          <div style={{ minHeight: 0, display: 'flex', flexDirection: 'column' }}>{stage}</div>
        </div>
        {mode === 'config' && summaryBar}
      </div>

        {/* Multi-Platform Generation Panel (Phase 10) */}
        <MultiPlatformPanel />
      </div>
    </Page>
  );
}
