/* ===== Generate flow -- template-based + AI-powered (inspiration) generation ===== */
import { useState, useEffect, useRef, type ReactNode, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { TemplatePicker, FormatGrid } from '../components/FormatGrid';
import { AsyncBoundary, Empty, Loading, ErrorState } from '../components/Async';
import { EmptyState } from '../components/EmptyState';
import { MultiPlatformPanel } from '../components/MultiPlatformPanel';
import { Page, Card } from '../components/ui';
import { PageHeader } from '../components/Navigation';
import { useApp } from '../lib/appContext';
import { useAsync, extractError } from '../lib/useAsync';
import { api, subscribeProgress, cacheUrl, type PreviewItem, type Frequency, type SocialFormatDTO, type TemplateDTO, type InspirationCategoryDTO, type PosterSetDTO, type GenerateProgressEvent } from '../lib/api';

type GenerationType = 'template' | 'ai';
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
  const [genType, setGenType] = useState<GenerationType>('template');
  const templates = useAsync(() => api.templates(client!.id), [client?.id], { key: `templates:${client?.id}` });
  const formats = useAsync(() => api.formats(), [], { key: 'formats' });
  const categories = useAsync(() => api.inspirationCategories(), [], { key: 'insp-cats' });
  const stats = useAsync(() => api.stats(), [], { key: 'stats' });

  if (!client) return <Empty label="Create a client to get started." />;
  if (templates.loading || formats.loading || categories.loading || stats.loading) return <Loading />;
  if (templates.error) return <ErrorState message={templates.error} onRetry={templates.refetch} />;
  if (formats.error) return <ErrorState message={formats.error} onRetry={formats.refetch} />;
  if (categories.error) return <ErrorState message={categories.error} onRetry={categories.refetch} />;

  const aiReady = stats.data?.ai?.configured ?? false;
  const canUseTemplate = templates.data?.length ?? false;
  const canUseAI = categories.data?.length ?? false;

  return (
    <Page>
      <PageHeader
        title="Poster Generation"
        description="Generate posters in multiple formats and optimize for different platforms"
        secondaryAction={{
          label: 'View Posters',
          icon: 'images',
          onClick: () => navigate('/posters')
        }}
      >
        <div style={{ display: 'flex', gap: 6, background: 'var(--background-secondary-subtle)', padding: 4, borderRadius: 'var(--radius-sm)' }}>
          <button className={`btn btn-sm ${genType === 'template' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setGenType('template')} disabled={!canUseTemplate}>
            <Icon name="layers" size={14} />Template
          </button>
          <button className={`btn btn-sm ${genType === 'ai' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setGenType('ai')} disabled={!canUseAI || !aiReady}>
            <Icon name="sparkles" size={14} />AI
          </button>
        </div>
      </PageHeader>

      {!canUseTemplate && !canUseAI ? (
        <EmptyState
          icon="layout"
          title="No generation methods available"
          description="Create a template first, or set up inspiration categories for AI generation."
          primaryAction={{
            label: 'Create Template',
            icon: 'plus',
            onClick: () => navigate('/templates'),
          }}
        />
      ) : genType === 'template' && !canUseTemplate ? (
        <EmptyState
          icon="layout"
          title="No templates available"
          description="Create a template first with your poster layout and layers."
          primaryAction={{
            label: 'Create Template',
            icon: 'plus',
            onClick: () => navigate('/templates'),
          }}
        />
      ) : genType === 'ai' && (!canUseAI || !aiReady) ? (
        <Card style={{ borderColor: 'color-mix(in oklab, var(--err) 35%, var(--line))' }}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>
            {!canUseAI ? 'No inspiration categories available' : 'AI generation isn\'t configured'}
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--ink-3)', marginTop: 2 }}>
            {!canUseAI
              ? 'Create inspiration categories with reference images to use AI generation.'
              : 'Add OPENAI_API_KEY to backend/.env and restart the backend.'}
          </div>
        </Card>
      ) : genType === 'template' ? (
        <GenerateTemplateInner clientId={client.id} templates={templates.data!} formats={formats.data ?? []} toast={toast} navigate={navigate} />
      ) : (
        <GenerateAIInner clientId={client.id} categories={categories.data ?? []} formats={formats.data ?? []} client={client} toast={toast} navigate={navigate} />
      )}

      <MultiPlatformPanel />
    </Page>
  );
}

function GenerateTemplateInner({ clientId, templates, formats, toast, navigate }: {
  clientId: string; templates: TemplateDTO[]; formats: SocialFormatDTO[]; toast: (m: string, opts?: any) => void; navigate: (to: string) => void;
}) {
  const fmtById = Object.fromEntries(formats.map((f) => [f.id, f]));
  const firstTemplate = templates[0];
  const defaultSel = (firstTemplate.currentVersion?.defaultFormats?.length ? firstTemplate.currentVersion.defaultFormats : formats.filter((f) => f.isDefault).map((f) => f.id))
    .filter((id: string) => fmtById[id]);

  const [templateId, setTemplateId] = useState(firstTemplate.id);
  const [selected, setSelected] = useState<string[]>(defaultSel);
  const [caption, setCaption] = useState('{{headline}} -- {{cta}}. Link in bio.');
  const [frequency, setFrequency] = useState<Frequency>('once');
  const [waFormat, setWaFormat] = useState(defaultSel.find((id: string) => fmtById[id]?.slug === 'whatsapp-status') ?? defaultSel[0] ?? '');

  const [mode, setMode] = useState<Mode>('config');
  const [previews, setPreviews] = useState<PreviewItem[] | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [progress, setProgress] = useState<Progress>({ done: 0, total: 0, sets: 0, setsDone: 0, log: [] });
  const unsubRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      if (unsubRef.current) {
        unsubRef.current();
        unsubRef.current = null;
      }
    };
  }, [clientId]);

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const runPreview = async () => {
    if (!selected.length) return;
    setPreviewBusy(true);
    try {
      setPreviews(await api.preview(clientId, { templateId, formatIds: selected }));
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
    unsubRef.current = subscribeProgress(clientId, (raw: GenerateProgressEvent) => {
      const e = raw;
      setProgress((p: Progress) => {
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
      await api.generate(clientId, { templateId, formatIds: selected, caption, frequency, waFormatId: waFormat || undefined });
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
                    <span style={{ fontSize: 12.5, fontWeight: 600 }}>{p.formatId && fmtById[p.formatId]?.name || p.slug}</span>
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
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
    </div>
  );
}

function GenerateAIInner({ clientId, categories, formats, client, toast, navigate }: {
  clientId: string; categories: InspirationCategoryDTO[]; formats: SocialFormatDTO[];
  client: { id: string; inspirationCategories?: { id: string; name: string }[] };
  toast: (m: string, opts?: any) => void; navigate: (to: string) => void;
}) {
  const fmtById = Object.fromEntries(formats.map((f) => [f.id, f]));
  const defaultSel = formats.filter((f) => f.isDefault).map((f) => f.id);

  const clientCatIds = new Set((client.inspirationCategories ?? []).map((c) => c.id));
  const ownCats = categories.filter((c) => clientCatIds.has(c.id));
  const pickList = ownCats.length ? ownCats : categories;

  const [categoryId, setCategoryId] = useState(pickList[0]?.id ?? '');
  const [prompt, setPrompt] = useState('');
  const [caption, setCaption] = useState('');
  const [selected, setSelected] = useState<string[]>(defaultSel.slice(0, 1));
  const [scheduleOn, setScheduleOn] = useState(false);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('09:00');
  const [frequency, setFrequency] = useState<Frequency>('once');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [result, setResult] = useState<PosterSetDTO | null>(null);

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const activeCat = categories.find((c) => c.id === categoryId);

  const generate = async () => {
    if (!categoryId) { setErr('Pick an inspiration field.'); return; }
    if (!prompt.trim()) { setErr('Write a prompt first.'); return; }
    if (!selected.length) { setErr('Pick at least one format.'); return; }
    setBusy(true); setErr(''); setResult(null);
    try {
      const scheduledFor = scheduleOn && date ? new Date(`${date}T${time || '09:00'}:00`).toISOString() : undefined;
      const { setId, posters } = await api.inspirationGenerate(clientId, {
        categoryId, prompt: prompt.trim(), formatIds: selected,
        caption: caption.trim() || undefined, scheduledFor, frequency: scheduleOn ? frequency : undefined,
      });
      setResult(await api.getSet(clientId, setId));
      toast(`Generated ${posters} poster${posters === 1 ? '' : 's'}`, { type: 'success' });
    } catch (e) {
      const errMsg = extractError(e);
      setErr(errMsg);
      toast(errMsg, { type: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const inputStyle = (kind?: 'textarea' | 'select'): CSSProperties => ({
    width: '100%', background: 'var(--surface)', border: '1px solid var(--line-2)', borderRadius: 10,
    padding: kind === 'textarea' ? '11px 13px' : '0 12px', height: kind === 'textarea' ? 'auto' : 40,
    fontSize: 13.5, color: 'var(--ink)', resize: 'vertical', appearance: 'none', outline: 'none', fontFamily: 'var(--font-ui)',
  });

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(360px, 460px) 1fr', gap: 'var(--gap)', alignItems: 'start' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
        <Card title="Inspiration field" sub={ownCats.length ? "This client's fields" : "No fields tagged on this client"}>
          <div style={{ position: 'relative' }}>
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} style={inputStyle('select')}>
              {pickList.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.imageCount} images</option>)}
            </select>
            <span style={{ position: 'absolute', right: 11, top: 12, pointerEvents: 'none', color: 'var(--ink-3)' }}><Icon name="chevronDown" size={15} /></span>
          </div>
          {activeCat?.description && <div style={{ fontSize: 12.5, color: 'var(--ink-3)', marginTop: 10 }}>{activeCat.description}</div>}
        </Card>

        <Card title="Prompt" sub="What you want to generate">
          <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="e.g., 'Modern minimalist poster with bold typography'" rows={3} style={inputStyle('textarea')} />
        </Card>

        <Card title="Formats" sub={`${selected.length} selected`}>
          <FormatGrid formats={formats} selected={selected} toggle={toggle} />
        </Card>

        <Card title="Caption" sub="Optional WhatsApp message">
          <textarea value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="e.g., 'Check out our latest designs'" rows={2} style={inputStyle('textarea')} />
        </Card>

        <Card title="Schedule">
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', marginBottom: 12 }}>
            <input type="checkbox" checked={scheduleOn} onChange={(e) => setScheduleOn(e.target.checked)} />
            <span style={{ fontWeight: 600 }}>Schedule for later</span>
          </label>
          {scheduleOn && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <label style={{ display: 'block' }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6 }}>Date</div>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={inputStyle()} />
              </label>
              <label style={{ display: 'block' }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6 }}>Time</div>
                <input type="time" value={time} onChange={(e) => setTime(e.target.value)} style={inputStyle()} />
              </label>
              <label style={{ display: 'block', gridColumn: '1/-1' }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6 }}>Repeat</div>
                <div style={{ position: 'relative' }}>
                  <select value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)} style={inputStyle('select')}>
                    {(['once', 'daily', 'weekly', 'monthly', 'yearly'] as Frequency[]).map((f) => <option key={f} value={f}>{f[0].toUpperCase() + f.slice(1)}</option>)}
                  </select>
                  <span style={{ position: 'absolute', right: 11, top: 12, pointerEvents: 'none', color: 'var(--ink-3)' }}><Icon name="chevronDown" size={15} /></span>
                </div>
              </label>
            </div>
          )}
        </Card>

        {err && <Card style={{ borderColor: 'color-mix(in oklab, var(--err) 35%, var(--line))' }}><div style={{ color: 'var(--err)', fontWeight: 600 }}>{err}</div></Card>}

        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-ghost" onClick={() => { setPrompt(''); setCaption(''); }} disabled={busy}>Clear</button>
          <button className="btn btn-primary" onClick={generate} disabled={busy || !prompt.trim() || !selected.length}>
            <Icon name="sparkles" size={15} />{busy ? 'Generating…' : 'Generate'}
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
        {result && (
          <>
            <Card title="Generated Posters" sub={`${result.posters?.length ?? 1} image(s)`}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 12 }}>
                {result.posters?.map((poster) => (
                  <div key={poster.id} className="rise" style={{ display: 'flex', flexDirection: 'column', gap: 8, overflow: 'hidden', borderRadius: 12, border: '1px solid var(--line)' }}>
                    <div style={{ background: 'var(--paper-2)', width: '100%', height: 180, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                      <img src={cacheUrl(poster.id)} alt={poster.fileName} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} onError={(e) => { (e.currentTarget.style.opacity = '0.15'); }} />
                    </div>
                    <div style={{ padding: '0 10px 10px', fontSize: 12, color: 'var(--ink-2)', wordBreak: 'break-word' }}>
                      {poster.fileName}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
            <Card>
              <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => navigate('/posters')}><Icon name="arrowRight" size={15} />View all in Posters</button>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
