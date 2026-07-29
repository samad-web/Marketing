/* ===== AI Studio -- generate posters from a text prompt via OpenAI Images. ===== */
import { useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { FormatGrid } from '../components/FormatGrid';
import { AIAssistantSidebar } from '../components/AIAssistantSidebar';
import { QualityChecker } from '../components/QualityChecker';
import { Page, PageHead, Card } from '../components/ui';
import { PageHeader, Breadcrumb } from '../components/Navigation';
import { Empty, Loading, ErrorState } from '../components/Async';
import { EmptyState } from '../components/EmptyState';
import { useApp } from '../lib/appContext';
import { useAsync, extractError } from '../lib/useAsync';
import { api, cacheUrl, type Frequency, type SocialFormatDTO, type PosterSetDTO, type SheetEntryDTO } from '../lib/api';
import { AsyncBoundary } from '../components/Async';
import { RecommendationCard } from '../components/RecommendationCard';
import { MOCK_RECOMMENDATIONS } from '../lib/mockData/workspace';

const PROMPT_TIPS = [
  'A vibrant Diwali sale poster, warm gold and crimson, fireworks, "Up to 50% off" in bold.',
  'Minimalist coffee-shop promo, cream background, single espresso cup, elegant serif headline.',
  'Energetic gym membership flyer, neon on dark, dynamic athlete silhouette, "New Year, New You".',
];

/** Case-insensitive cell lookup across a sheet row's columns. */
function pickCell(cells: Record<string, string>, ...names: string[]): string | undefined {
  const lower: Record<string, string> = {};
  for (const [k, v] of Object.entries(cells)) lower[k.toLowerCase().trim()] = v;
  return names.map((n) => lower[n.toLowerCase()]).find((v) => v && v.trim());
}
/** Build an AI prompt from a sheet row (mirrors the backend's promptFromCells). */
function promptFromRow(cells: Record<string, string>): string {
  const headline = pickCell(cells, 'headline', 'title', 'concept', 'idea');
  const sub = pickCell(cells, 'sub', 'subtitle', 'description', 'details', 'body');
  const cta = pickCell(cells, 'cta', 'call to action', 'button');
  const badge = pickCell(cells, 'badge', 'discount', 'offer');
  const brand = pickCell(cells, 'logo', 'brand');
  const accent = pickCell(cells, 'accent', 'color', 'primary');
  const parts = ['A polished, professional marketing poster.'];
  if (headline) parts.push(`Headline text reads exactly: "${headline}".`);
  if (sub) parts.push(`Supporting text: "${sub}".`);
  if (cta) parts.push(`Call-to-action button text: "${cta}".`);
  if (badge) parts.push(`Show a corner offer badge: "${badge}".`);
  if (brand) parts.push(`Brand name: "${brand}".`);
  if (accent) parts.push(`Use ${accent} as the primary brand colour.`);
  parts.push('Modern, bold, high-contrast design with clean legible typography and balanced composition.');
  return parts.join(' ');
}
const rowLabel = (cells: Record<string, string>) =>
  pickCell(cells, 'headline', 'title', 'concept', 'idea', 'caption') || Object.values(cells).find((v) => v?.trim()) || '(empty row)';

const inputStyle = (kind?: 'textarea' | 'select'): CSSProperties => ({
  width: '100%', background: 'var(--surface)', border: '1px solid var(--line-2)', borderRadius: 10,
  padding: kind === 'textarea' ? '11px 13px' : '0 12px', height: kind === 'textarea' ? 'auto' : 40,
  fontSize: 13.5, color: 'var(--ink)', resize: 'vertical', appearance: 'none', outline: 'none', fontFamily: 'var(--font-ui)',
});
const lbl: CSSProperties = { fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 6 };

export default function AiStudioView() {
  const { client, toast } = useApp();
  const navigate = useNavigate();
  const formats = useAsync(() => api.formats(), [], { key: 'formats' });
  const stats = useAsync(() => api.stats(), [], { key: 'stats' });

  if (!client) {
    return (
      <Page>
        <PageHeader title="AI Studio" description="No client selected" />
        <EmptyState
          icon="users"
          title="No client selected"
          description="Pick a client from the Clients Hub to generate AI posters."
          primaryAction={{
            label: 'Go to Clients',
            icon: 'users',
            onClick: () => navigate('/admin'),
          }}
        />
      </Page>
    );
  }
  if (formats.loading || stats.loading) return <Loading />;
  if (formats.error) return <ErrorState message={formats.error} onRetry={formats.refetch} />;

  return <AiStudioInner
    clientId={client.id}
    formats={formats.data ?? []}
    aiReady={stats.data?.ai?.configured ?? false}
    model={stats.data?.ai?.model ?? 'gpt-image-1'}
    toast={toast}
    navigate={navigate}
  />;
}

function AiStudioInner({ clientId, formats, aiReady, model, toast, navigate }: {
  clientId: string; formats: SocialFormatDTO[]; aiReady: boolean; model: string;
  toast: (m: string) => void; navigate: (to: string) => void;
}) {
  const fmtById = Object.fromEntries(formats.map((f) => [f.id, f]));
  const defaultSel = formats.filter((f) => f.isDefault).map((f) => f.id);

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
  const [importing, setImporting] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<'assistant' | 'quality' | 'improve' | 'history'>('assistant');
  const [recommendations, setRecommendations] = useState(MOCK_RECOMMENDATIONS);

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const generate = async () => {
    if (!prompt.trim()) { setErr('Write a prompt first.'); return; }
    if (!selected.length) { setErr('Pick at least one format.'); return; }
    setBusy(true); setErr(''); setResult(null);
    try {
      const scheduledFor = scheduleOn && date ? new Date(`${date}T${time || '09:00'}:00`).toISOString() : undefined;
      const { setId, posters } = await api.aiGenerate(clientId, {
        prompt: prompt.trim(),
        formatIds: selected,
        caption: caption.trim() || undefined,
        scheduledFor,
        frequency: scheduleOn ? frequency : undefined,
      });
      const set = await api.getSet(clientId, setId);
      setResult(set);
      toast(`Generated ${posters} poster${posters === 1 ? '' : 's'}`);
    } catch (e) {
      setErr(extractError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page>
      <Breadcrumb />
      <PageHeader
        title="AI Studio"
        description={`Describe a poster -- ${model} renders it, then its saved and schedulable`}
        secondaryAction={{
          label: "All posters",
          icon: "images",
          onClick: () => navigate("/posters"),
        }}
      />

      {!aiReady && (
        <Card style={{ borderColor: 'color-mix(in oklab, var(--err) 35%, var(--line))' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 40, height: 40, borderRadius: 11, background: 'color-mix(in oklab, var(--err) 14%, transparent)', color: 'var(--err)', display: 'grid', placeItems: 'center', flex: 'none' }}><Icon name="bolt" size={20} /></div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>AI generation isn't configured</div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-3)', marginTop: 2 }}>Add <span style={{ fontFamily: 'var(--font-mono)' }}>OPENAI_API_KEY</span> to <span style={{ fontFamily: 'var(--font-mono)' }}>backend/.env</span> and restart the backend. You can still set things up below.</div>
            </div>
          </div>
        </Card>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 'var(--gap)', alignItems: 'start' }}>
        {/* ---- left: main layout ---- */}
        <div className="two-col-layout">
          {/* ---- left: prompt + options ---- */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
          <Card title="Prompt" sub="Describe the whole poster -- text, style, colours, mood"
            right={<button className="btn btn-ghost btn-sm" onClick={() => setImporting(true)}><Icon name="sheet" size={14} />Import from Sheet</button>}>
            <textarea autoFocus value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={5}
              placeholder='e.g. A bold summer-sale poster for a fashion store, magenta and citron, "Up to 40% off", modern sans-serif, clean composition.'
              style={inputStyle('textarea')} />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
              {PROMPT_TIPS.map((t, i) => (
                <button key={i} className="btn btn-ghost btn-sm" style={{ fontSize: 11.5 }} onClick={() => setPrompt(t)}>
                  <Icon name="sparkles" size={12} />Example {i + 1}
                </button>
              ))}
            </div>
          </Card>

          <Card title="Formats" sub="One image is generated per format -- each is a separate AI call">
            <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
              <button className="btn btn-ghost btn-sm" onClick={() => setSelected(defaultSel)}>Defaults</button>
              {selected.length > 0 && <button className="btn btn-ghost btn-sm" onClick={() => setSelected([])}>Clear</button>}
              <span style={{ marginLeft: 'auto', fontSize: 12.5, color: 'var(--ink-3)', alignSelf: 'center' }}><b style={{ color: 'var(--brand-ink)' }}>{selected.length}</b> selected</span>
            </div>
            <FormatGrid formats={formats} selected={selected} toggle={toggle} />
          </Card>

          <Card title="Send & schedule" sub="Optional -- caption + when to send to the client's WhatsApp">
            <label style={{ display: 'block', marginBottom: 13 }}>
              <div style={lbl}>Caption <span style={{ color: 'var(--ink-3)', fontWeight: 400 }}>· WhatsApp message text</span></div>
              <textarea value={caption} onChange={(e) => setCaption(e.target.value)} rows={2} placeholder="🎉 Big summer sale -- up to 40% off!" style={inputStyle('textarea')} />
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 9, cursor: 'pointer', marginBottom: scheduleOn ? 13 : 0 }}>
              <input type="checkbox" checked={scheduleOn} onChange={(e) => setScheduleOn(e.target.checked)} />
              <span style={{ fontSize: 13 }}>Schedule a send</span>
            </label>
            {scheduleOn && (
              <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 1fr', gap: 10 }}>
                <label><div style={lbl}>Date</div><input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={inputStyle()} /></label>
                <label><div style={lbl}>Time</div><input type="time" value={time} onChange={(e) => setTime(e.target.value)} style={inputStyle()} /></label>
                <label><div style={lbl}>Repeat</div>
                  <div style={{ position: 'relative' }}>
                    <select value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)} style={inputStyle('select')}>
                      {(['once', 'daily', 'weekly', 'monthly', 'yearly'] as Frequency[]).map((f) => <option key={f} value={f}>{f[0].toUpperCase() + f.slice(1)}</option>)}
                    </select>
                    <span style={{ position: 'absolute', right: 10, top: 12, pointerEvents: 'none', color: 'var(--ink-3)' }}><Icon name="chevronDown" size={14} /></span>
                  </div>
                </label>
              </div>
            )}
          </Card>

          {err && <div style={{ fontSize: 13, color: 'var(--err)', padding: '0 4px' }}>✗ {err}</div>}
          <button className="btn btn-primary" disabled={busy || !aiReady} onClick={generate} style={{ height: 46, fontSize: 14.5 }}>
            {busy ? <><Spinner size={16} />Generating… (this can take ~10-30s per format)</> : <><Icon name="sparkles" size={17} fill />Generate poster</>}
          </button>
        </div>

        {/* ---- right: result ---- */}
        <Card title="Result" sub={result ? `${result.posters.length} poster(s) · saved to this client` : 'Your generated poster appears here'} style={{ minHeight: 360 }}>
          {busy ? (
            <div style={{ display: 'grid', placeItems: 'center', padding: '70px 20px', textAlign: 'center', color: 'var(--ink-3)', gap: 14 }}>
              <span style={{ color: 'var(--brand)' }}><Spinner size={30} /></span>
              <div style={{ maxWidth: 320, fontSize: 13 }}>Calling {model}… generating one image per selected format and cropping to each ratio.</div>
            </div>
          ) : result ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 16 }}>
                {result.posters.map((p) => (
                  <div key={p.id} className="rise" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'grid', placeItems: 'center', minHeight: 240, padding: 8, borderRadius: 12, background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
                      <img src={`/api/clients/${clientId}/posters/${p.id}/view`} alt={p.fileName} style={{ maxWidth: '100%', maxHeight: 500, borderRadius: 6, objectFit: 'contain' }} />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                      <span style={{ fontSize: 12.5, fontWeight: 600 }}>{p.formatId && fmtById[p.formatId]?.name || 'Poster'}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, color: 'var(--ink-3)', marginLeft: 'auto' }}>{p.width}×{p.height}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button className="btn btn-ghost" onClick={() => { setResult(null); setPrompt(''); }}><Icon name="refresh" size={15} />New poster</button>
                <button className="btn btn-ghost" onClick={() => navigate('/schedule')}><Icon name="calendar" size={15} />Schedule</button>
                <button className="btn btn-primary" disabled={!result.id} onClick={async () => { await api.sendNow(clientId, result.id); toast('Queued for dispatch'); }}><Icon name="send" size={15} />Send now</button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', placeItems: 'center', padding: '70px 20px', textAlign: 'center', color: 'var(--ink-3)', gap: 12 }}>
              <div style={{ width: 60, height: 60, borderRadius: 16, background: 'var(--surface-2)', border: '1px dashed var(--line-2)', display: 'grid', placeItems: 'center' }}><Icon name="sparkles" size={26} /></div>
              <div style={{ maxWidth: 320, fontSize: 13 }}>Write a prompt, pick your formats, and hit <b>Generate poster</b>. Results are saved to this client and show up in Posters.</div>
            </div>
          )}
        </Card>
        </div>

        {/* ---- right: AI & Quality Sidebar ---- */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
          {/* Tab Navigation */}
          <Card style={{ padding: '8px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
              {(['assistant', 'quality', 'improve', 'history'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setSidebarTab(tab)}
                  title={tab}
                  style={{
                    padding: '8px 10px',
                    fontSize: 10.5,
                    fontWeight: 600,
                    borderRadius: 'var(--radius-sm)',
                    border: sidebarTab === tab ? '2px solid var(--brand)' : '1px solid var(--line)',
                    background: sidebarTab === tab ? 'var(--brand)08' : 'transparent',
                    color: sidebarTab === tab ? 'var(--brand)' : 'var(--ink)',
                    cursor: 'pointer',
                    textTransform: 'capitalize',
                    transition: 'all 0.2s'
                  }}
                >
                  {tab === 'assistant' && <Icon name="sparkles" size={11} />}
                  {tab === 'quality' && <Icon name="check-circle" size={11} />}
                  {tab === 'improve' && <Icon name="zap" size={11} />}
                  {tab === 'history' && <Icon name="history" size={11} />}
                </button>
              ))}
            </div>
          </Card>

          {/* Tab Content */}
          {sidebarTab === 'assistant' && <AIAssistantSidebar />}
          {sidebarTab === 'quality' && <QualityChecker />}
          {sidebarTab === 'improve' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
              {recommendations.length > 0 ? (
                <RecommendationCard recommendations={recommendations} onDismiss={(id) => setRecommendations(recommendations.filter(r => r.id !== id))} />
              ) : (
                <Card>
                  <div style={{ textAlign: 'center', color: 'var(--ink-3)', fontSize: 13, padding: '20px 0' }}>
                    <Icon name="sparkles" size={24} style={{ marginBottom: 8, opacity: 0.5 }} />
                    <div>No recommendations yet</div>
                  </div>
                </Card>
              )}
            </div>
          )}
          {sidebarTab === 'history' && (
            <Card title="Generation history">
              {result ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ fontSize: 12, fontWeight: 600 }}>Latest generation</div>
                  <div style={{ fontSize: 13, color: 'var(--ink-2)' }}>
                    {result.posters.length} poster{result.posters.length !== 1 ? 's' : ''} generated
                  </div>
                  <button className="btn btn-ghost btn-sm" onClick={() => navigate('/posters')}>
                    <Icon name="arrowRight" size={14} />View all
                  </button>
                </div>
              ) : (
                <div style={{ textAlign: 'center', color: 'var(--ink-3)', fontSize: 13, padding: '20px 0' }}>
                  <Icon name="history" size={24} style={{ marginBottom: 8, opacity: 0.5 }} />
                  <div>No generation history yet</div>
                </div>
              )}
            </Card>
          )}
        </div>
      </div>

      {importing && (
        <SheetImportModal
          clientId={clientId}
          onClose={() => setImporting(false)}
          onPick={(cells) => {
            setPrompt(promptFromRow(cells));
            const cap = pickCell(cells, 'caption', 'message', 'text');
            if (cap) setCaption(cap);
            const date = pickCell(cells, 'date', 'send date', 'scheduled');
            if (date) { setScheduleOn(true); setDate(date); const t = pickCell(cells, 'time', 'send time'); if (t) setTime(t); }
            setImporting(false);
            toast('Imported from sheet -- tweak the prompt and generate');
          }}
        />
      )}
    </Page>
  );
}

/** Picker that lists rows from the client's linked Google Sheet to seed a prompt. */
function SheetImportModal({ clientId, onClose, onPick }: {
  clientId: string; onClose: () => void; onPick: (cells: Record<string, string>) => void;
}) {
  const sheet = useAsync(() => api.sheetRows(clientId), [clientId], { key: `sheet:${clientId}` });
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 200, background: 'rgba(0,0,0,.45)', display: 'grid', placeItems: 'center', padding: 20 }}>
      <div onClick={(e) => e.stopPropagation()} className="card rise" style={{ width: 560, maxWidth: '100%', maxHeight: '80vh', display: 'flex', flexDirection: 'column', padding: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '16px 18px', borderBottom: '1px solid var(--line)' }}>
          <Icon name="sheet" size={18} style={{ color: 'var(--ok)' }} />
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 16, flex: 1 }}>Import a concept from your sheet</div>
          <button className="icon-btn" onClick={onClose}><Icon name="x" size={16} /></button>
        </div>
        <div style={{ overflowY: 'auto', padding: 12 }}>
          <AsyncBoundary state={sheet}>
            {(data) => !data.sheetId ? (
              <div style={{ padding: 30, textAlign: 'center', color: 'var(--ink-3)', fontSize: 13 }}>No sheet connected. Set <span style={{ fontFamily: 'var(--font-mono)' }}>GOOGLE_SHEET_ID</span> in the backend .env.</div>
            ) : data.rows.length === 0 ? (
              <div style={{ padding: 30, textAlign: 'center', color: 'var(--ink-3)', fontSize: 13 }}>The sheet has no rows yet. Add concepts in the Sheet section first.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {data.rows.map((r: SheetEntryDTO) => (
                  <button key={r.hash ?? ''} onClick={() => onPick(r)} className="card"
                    style={{ textAlign: 'left', padding: '11px 13px', display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', border: '1px solid var(--line)' }}>
                    <Icon name="sparkles" size={15} style={{ color: 'var(--brand)', flex: 'none' }} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{rowLabel(r)}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-3)', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {Object.entries(r.cells).filter(([, v]) => v?.trim()).slice(0, 4).map(([k, v]) => `${k}: ${v}`).join('  ·  ')}
                      </div>
                    </div>
                    <Icon name="arrowRight" size={15} style={{ color: 'var(--ink-3)', flex: 'none' }} />
                  </button>
                ))}
              </div>
            )}
          </AsyncBoundary>
        </div>
      </div>
    </div>
  );
}

function Spinner({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" style={{ animation: 'spin .8s linear infinite' }}>
    <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="3" strokeOpacity=".22" />
    <path d="M12 3a9 9 0 0 1 9 9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>;
}
