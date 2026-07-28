import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { PosterArt } from '../components/PosterArt';
import { Page, PageHead, Segmented, Toggle } from '../components/ui';
import { PageHeader, Breadcrumb } from '../components/Navigation';
import { AsyncBoundary, Empty } from '../components/Async';
import { EmptyState } from '../components/EmptyState';
import { SkeletonCard } from '../components/Skeleton';
import { useApp } from '../lib/appContext';
import { useAsync } from '../lib/useAsync';
import { api, type TemplateDTO, type TemplateLayer } from '../lib/api';
import { SAMPLE, styleForTemplate } from '../lib/data';

interface EditorLayer { id: string; type: 'text' | 'image' | 'button'; label: string; x: number; y: number; w: number; h: number; color: string; font: 'Display' | 'UI' | 'Mono'; size: number; source?: string; }
const LAYER_ICON: Record<string, string> = { image: 'images', text: 'list', button: 'zap' };

const RATIOS = [
  { label: '1:1', w: 1080, h: 1080 },
  { label: '4:5', w: 1080, h: 1350 },
  { label: '9:16', w: 1080, h: 1920 },
  { label: '1.91:1', w: 1200, h: 627 },
  { label: '2:3', w: 1000, h: 1500 },
];

function fontKind(family?: string): EditorLayer['font'] {
  const f = (family ?? '').toLowerCase();
  if (f.includes('hanken')) return 'UI';
  if (f.includes('mono')) return 'Mono';
  return 'Display';
}
function fontFamily(kind: EditorLayer['font']): string {
  return kind === 'UI' ? 'Hanken Grotesk' : kind === 'Mono' ? 'Space Mono' : 'Bricolage Grotesque';
}
function toEditor(layers: TemplateLayer[]): EditorLayer[] {
  return layers.map((l, i) => ({
    id: l.source || `${l.type}-${i}`, type: l.type as 'text' | 'image' | 'button', label: l.source || l.type,
    x: l.xPct ?? 0, y: l.yPct ?? 0, w: l.wPct ?? 100, h: l.hPct ?? 100, color: l.color || '#E6197C', font: fontKind(l.font), size: l.size ?? 30, source: l.source,
  }));
}
function toApi(layers: EditorLayer[]): TemplateLayer[] {
  return layers.map((l) => ({
    type: l.type, xPct: l.x, yPct: l.y, wPct: l.w, hPct: l.h, anchor: 'top-left',
    font: fontFamily(l.font), size: l.size, color: l.color, source: l.source ?? l.id,
  }));
}

export default function TemplatesView() {
  const { client, toast } = useApp();
  const navigate = useNavigate();
  const templates = useAsync(() => api.templates(client!.id), [client?.id], { key: `templates:${client?.id}` });
  const [editing, setEditing] = useState<TemplateDTO | null>(null);
  const [creating, setCreating] = useState(false);

  if (!client) {
    return (
      <Page>
        <PageHeader title="Templates" description="No client selected" />
        <EmptyState
          icon="users"
          title="No client selected"
          description="Pick a client from the Clients Hub to view its poster templates."
          primaryAction={{
            label: 'Go to Clients',
            icon: 'users',
            onClick: () => navigate('/admin'),
          }}
        />
      </Page>
    );
  }
  if (creating) return <CreateTemplateModal clientId={client.id} onBack={() => { setCreating(false); templates.refetch(); }} toast={toast} />;
  if (editing) return <TemplateEditor clientId={client.id} template={editing} onBack={() => { setEditing(null); templates.refetch(); }} toast={toast} />;

  return (
    <Page>
      <Breadcrumb />
      <PageHeader
        title="Templates"
        description="Percentage-based layouts that redraw across every format"
        action={{
          label: 'Create Template',
          icon: 'plus',
          onClick: () => setCreating(true),
        }}
      />
      <AsyncBoundary
        state={templates}
        empty={(t) => t.length === 0}
        skeleton={<SkeletonCard count={3} />}
      >
        {(list) => {
          if (list.length === 0) {
            return (
              <EmptyState
                icon="layers"
                title="No templates yet"
                description="Create your first template to define the layout and structure for generating posters across multiple formats."
                primaryAction={{
                  label: 'Create Template',
                  icon: 'plus',
                  onClick: () => setCreating(true),
                }}
              />
            );
          }
          return (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 'var(--gap)' }}>
            {list.map((t) => (
              <div key={t.id} className="card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 11 }}>
                <div style={{ borderRadius: 12, overflow: 'hidden', height: 168, display: 'grid', placeItems: 'center', background: 'var(--paper-2)' }}>
                  <PosterArt campaign={SAMPLE} style={styleForTemplate(t.name)} w={1080} h={1080} box={{ w: 168, h: 168 }} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 15 }}>{t.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>{t.currentVersion?.layers?.length ?? 0} layers · {t.currentVersion?.defaultFormats?.length ?? 0} default formats</div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button className="btn btn-primary btn-sm" style={{ marginLeft: 'auto' }} onClick={() => setEditing(t)}><Icon name="layers" size={13} />Edit</button>
                </div>
              </div>
            ))}
          </div>
          );
        }}
      </AsyncBoundary>
    </Page>
  );
}

function CreateTemplateModal({ clientId, onBack, toast }: { clientId: string; onBack: () => void; toast: (m: string, opts?: any) => void }) {
  const [name, setName] = useState('');
  const [ratioIdx, setRatioIdx] = useState(0);
  const [formats, setFormats] = useState(['instagram', 'linkedin']);
  const [loading, setLoading] = useState(false);

  const f = RATIOS[ratioIdx];

  const handleCreate = async () => {
    if (!name.trim()) {
      toast('Template name is required', { type: 'warning' });
      return;
    }

    setLoading(true);
    try {
      const defaultLayers: TemplateLayer[] = [
        { type: 'image', xPct: 0, yPct: 0, wPct: 100, hPct: 70, anchor: 'top-left', color: '#ffffff', source: 'background' },
        { type: 'text', xPct: 5, yPct: 72, wPct: 90, hPct: 15, anchor: 'top-left', font: 'Bricolage Grotesque', size: 36, color: '#ffffff', source: 'headline' },
        { type: 'text', xPct: 5, yPct: 88, wPct: 90, hPct: 10, anchor: 'top-left', font: 'Hanken Grotesk', size: 16, color: '#ffffff', source: 'description' },
      ];

      const response = await api.createTemplate(clientId, {
        name,
        layers: defaultLayers,
        defaultFormats: formats,
        safeZone: { top: 7, right: 7, bottom: 7, left: 7 },
      });

      toast('Template created successfully', { type: 'success' });
      onBack();
    } catch (err) {
      toast('Failed to create template. Please try again.', { type: 'error' });
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const toggleFormat = (fmt: string) => {
    setFormats((fmts) =>
      fmts.includes(fmt) ? fmts.filter((f) => f !== fmt) : [...fmts, fmt]
    );
  };

  return (
    <div className="scroll-area" style={{ padding: 'var(--pad)' }}>
      <div style={{ maxWidth: 600, margin: '0 auto' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 28 }}>
          <button
            className="icon-btn"
            onClick={onBack}
            style={{ border: '1px solid var(--line)' }}
          >
            <Icon name="chevron" size={16} style={{ transform: 'rotate(180deg)' }} />
          </button>
          <div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 28, letterSpacing: '-.02em', margin: 0 }}>Create Template</h1>
            <p style={{ fontSize: 13, color: 'var(--ink-3)', margin: '4px 0 0 0' }}>Set up a new poster template</p>
          </div>
        </div>

        {/* Form */}
        <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Template Name */}
          <label style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14, color: 'var(--ink)' }}>Template Name</div>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Social Media Banner, Promotional Poster"
              style={{
                padding: '12px 14px',
                borderRadius: 10,
                border: '1px solid var(--line-2)',
                background: 'var(--surface)',
                color: 'var(--ink)',
                fontSize: 14,
                fontFamily: 'var(--font-ui)',
                outline: 'none',
              }}
            />
            <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>A descriptive name for this template design</div>
          </label>

          {/* Default Ratio */}
          <label style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14, color: 'var(--ink)' }}>Default Ratio</div>
            <Segmented
              value={String(ratioIdx)}
              onChange={(v) => setRatioIdx(Number(v))}
              options={RATIOS.map((r, i) => ({ value: String(i), label: r.label }))}
            />
            <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>Template will adapt to all formats, this is the default editing size ({f.w}×{f.h})</div>
          </label>

          {/* Format Support */}
          <label style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14, color: 'var(--ink)' }}>Default Formats</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8 }}>
              {[
                { id: 'instagram', label: 'Instagram', emoji: '📸' },
                { id: 'linkedin', label: 'LinkedIn', emoji: '💼' },
                { id: 'facebook', label: 'Facebook', emoji: '👥' },
                { id: 'twitter', label: 'Twitter', emoji: '𝕏' },
              ].map((fmt) => (
                <button
                  key={fmt.id}
                  onClick={() => toggleFormat(fmt.id)}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    border: `2px solid ${formats.includes(fmt.id) ? 'var(--brand)' : 'var(--line)'}`,
                    background: formats.includes(fmt.id)
                      ? 'color-mix(in oklab, var(--brand) 10%, var(--surface))'
                      : 'var(--surface)',
                    color: formats.includes(fmt.id) ? 'var(--brand-ink)' : 'var(--ink-2)',
                    cursor: 'pointer',
                    fontSize: 13,
                    fontWeight: 600,
                    fontFamily: 'var(--font-display)',
                    transition: 'all 0.2s',
                  }}
                >
                  <span style={{ marginRight: 6 }}>{fmt.emoji}</span>
                  {fmt.label}
                </button>
              ))}
            </div>
            <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>Select which formats this template will be generated in</div>
          </label>

          {/* Preview */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14, color: 'var(--ink)' }}>Preview</div>
            <div style={{ display: 'flex', justifyContent: 'center', padding: '20px', background: 'var(--paper-2)', borderRadius: 10 }}>
              <div
                style={{
                  width: Math.min(200, f.w / 4),
                  height: Math.min(200, f.h / 4),
                  borderRadius: 6,
                  overflow: 'hidden',
                  background: '#1a151e',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 12,
                  color: 'var(--ink-3)',
                  border: '1px solid var(--line)',
                }}
              >
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 11, color: 'var(--ink-3)', marginBottom: 4 }}>{f.w}×{f.h}</div>
                  <div style={{ fontSize: 10, color: 'var(--ink-4)' }}>Template preview</div>
                </div>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: 10, paddingTop: 12, justifyContent: 'flex-end' }}>
            <button
              className="btn btn-ghost"
              onClick={onBack}
              disabled={loading}
              style={{ flex: 1, maxWidth: 150 }}
            >
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={handleCreate}
              disabled={loading || !name.trim()}
              style={{ flex: 1, maxWidth: 150 }}
            >
              <Icon name={loading ? 'loader' : 'plus'} size={16} />
              {loading ? 'Creating...' : 'Create Template'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function TemplateEditor({ clientId, template, onBack, toast }: { clientId: string; template: TemplateDTO; onBack: () => void; toast: (m: string, opts?: any) => void }) {
  const [layers, setLayers] = useState<EditorLayer[]>(() => toEditor(template.currentVersion?.layers ?? []));
  const [selId, setSelId] = useState<string>('');
  const [ratioIdx, setRatioIdx] = useState(0);
  const [safe, setSafe] = useState(true);
  const [name, setName] = useState(template.name);
  const canvasRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; sx: number; sy: number; ox: number; oy: number } | null>(null);
  const f = RATIOS[ratioIdx];
  const sel = layers.find((l) => l.id === selId) ?? layers[0];
  useEffect(() => { if (!selId && layers[0]) setSelId(layers[0].id); }, [selId, layers]);

  const maxW = 440, maxH = 500;
  const scale = Math.min(maxW / f.w, maxH / f.h);
  const cw = f.w * scale, ch = f.h * scale;

  const onDown = (e: React.MouseEvent, l: EditorLayer) => { e.preventDefault(); setSelId(l.id); drag.current = { id: l.id, sx: e.clientX, sy: e.clientY, ox: l.x, oy: l.y }; };
  useEffect(() => {
    const move = (e: MouseEvent) => {
      if (!drag.current || !canvasRef.current) return;
      const r = canvasRef.current.getBoundingClientRect();
      const dx = ((e.clientX - drag.current.sx) / r.width) * 100;
      const dy = ((e.clientY - drag.current.sy) / r.height) * 100;
      setLayers((ls) => ls.map((l) => l.id === drag.current!.id ? { ...l, x: Math.max(0, Math.min(100 - l.w, drag.current!.ox + dx)), y: Math.max(0, Math.min(100 - l.h, drag.current!.oy + dy)) } : l));
    };
    const up = () => { drag.current = null; };
    window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
    return () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); };
  }, []);
  const upd = (patch: Partial<EditorLayer>) => setLayers((ls) => ls.map((l) => l.id === selId ? { ...l, ...patch } : l));

  const save = async () => {
    try {
      await api.updateTemplate(clientId, template.id, { name, layers: toApi(layers), safeZone: template.currentVersion?.safeZoneJson ?? { top: 7, right: 7, bottom: 7, left: 7 }, defaultFormats: template.currentVersion?.defaultFormats ?? [] });
      toast('Template saved successfully', { type: 'success' });
      onBack();
    } catch (err) {
      toast('Failed to save template. Please try again.', { type: 'error' });
      console.error(err);
    }
  };

  if (!sel) return <Empty label="This template has no layers." />;

  return (
    <div className="scroll-area" style={{ padding: 'var(--pad)' }}>
      <div style={{ maxWidth: 1240, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
          <button className="icon-btn" onClick={onBack} style={{ border: '1px solid var(--line)' }}><Icon name="chevron" size={16} style={{ transform: 'rotate(180deg)' }} /></button>
          <div style={{ flex: 1 }}>
            <input value={name} onChange={(e) => setName(e.target.value)} style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 22, letterSpacing: '-.02em', background: 'transparent', border: 'none', outline: 'none', color: 'var(--ink)', width: '100%' }} />
            <div style={{ fontSize: 12.5, color: 'var(--ink-3)', fontFamily: 'var(--font-mono)' }}>layers_json · positions stored as % · safe-zone aware</div>
          </div>
          <button className="btn btn-primary" onClick={save}><Icon name="check" size={16} />Save</button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '230px 1fr 250px', gap: 'var(--gap)', alignItems: 'start' }}>
          <div className="card" style={{ padding: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: 10 }}>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--ink-3)' }}>Layers</span>
              <button className="btn btn-ghost btn-sm" style={{ marginLeft: 'auto' }} onClick={() => { const id = 'l' + Date.now(); setLayers((ls) => [...ls, { id, type: 'text', label: 'New text', x: 20, y: 30, w: 40, h: 8, color: '#6B2BF2', font: 'UI', size: 30, source: id }]); setSelId(id); }}><Icon name="plus" size={13} /></button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              {layers.map((l) => (
                <div key={l.id} onClick={() => setSelId(l.id)} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '8px 9px', borderRadius: 9, cursor: 'pointer', background: selId === l.id ? 'color-mix(in oklab, var(--brand) 10%, transparent)' : 'transparent', color: selId === l.id ? 'var(--brand-ink)' : 'var(--ink-2)' }}>
                  <span style={{ width: 9, height: 9, borderRadius: 3, background: l.color, flex: 'none' }} />
                  <Icon name={LAYER_ICON[l.type]} size={14} />
                  <span style={{ fontSize: 13, fontWeight: selId === l.id ? 600 : 500, flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l.label}</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 9.5, color: 'var(--ink-3)', textTransform: 'uppercase' }}>{l.type}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, alignSelf: 'stretch', flexWrap: 'wrap' }}>
              <Segmented value={String(ratioIdx)} onChange={(v) => setRatioIdx(Number(v))} options={RATIOS.map((r, i) => ({ value: String(i), label: r.label }))} />
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--ink-3)' }}>{f.w}×{f.h}</span>
              <label style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.5, color: 'var(--ink-2)' }}><Toggle on={safe} onClick={() => setSafe((s) => !s)} />Safe zone</label>
            </div>
            <div ref={canvasRef} style={{ position: 'relative', width: cw, height: ch, borderRadius: 8, overflow: 'hidden', flex: 'none', boxShadow: 'var(--shadow-2)' }}>
              <PosterArt campaign={SAMPLE} style={styleForTemplate(name)} w={f.w} h={f.h} box={{ w: cw, h: ch }} />
              <div style={{ position: 'absolute', inset: 0 }}>
                {safe && <div style={{ position: 'absolute', left: '7%', top: '7%', right: '7%', bottom: '7%', border: '1px dashed rgba(255,255,255,.7)', borderRadius: 4, pointerEvents: 'none' }} />}
                {layers.map((l) => {
                  const on = l.id === selId;
                  return (
                    <div key={l.id} className="layer-box" onMouseDown={(e) => onDown(e, l)} style={{ position: 'absolute', left: l.x + '%', top: l.y + '%', width: l.w + '%', height: l.h + '%', border: `1.5px solid ${on ? '#fff' : 'rgba(255,255,255,.45)'}`, borderRadius: 3, background: on ? 'rgba(255,255,255,.12)' : 'transparent' }}>
                      <span style={{ position: 'absolute', top: -16, left: -1, fontFamily: 'var(--font-mono)', fontSize: 9, color: '#fff', background: on ? l.color : 'rgba(0,0,0,.45)', padding: '1px 5px', borderRadius: 3, whiteSpace: 'nowrap' }}>{l.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
            <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>Drag any layer · positions are stored as % so the layout adapts to every ratio</div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap)' }}>
            <div className="card" style={{ padding: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <span style={{ width: 10, height: 10, borderRadius: 3, background: sel.color }} />
                <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14 }}>{sel.label}</span>
                <button className="icon-btn" style={{ width: 28, height: 28, marginLeft: 'auto' }} onClick={() => { setLayers((ls) => ls.filter((l) => l.id !== selId)); setSelId(''); }}><Icon name="x" size={14} /></button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9 }}>
                {([['x', 'X %'], ['y', 'Y %'], ['w', 'W %'], ['h', 'H %']] as [keyof EditorLayer, string][]).map(([k, lab]) => (
                  <label key={k} style={{ fontSize: 11, color: 'var(--ink-3)', fontWeight: 600 }}>{lab}
                    <input type="number" value={Math.round(sel[k] as number)} onChange={(e) => upd({ [k]: Math.max(0, Math.min(100, +e.target.value)) } as Partial<EditorLayer>)} style={{ width: '100%', marginTop: 4, height: 32, padding: '0 8px', borderRadius: 8, border: '1px solid var(--line-2)', background: 'var(--surface)', color: 'var(--ink)', fontSize: 13, fontFamily: 'var(--font-mono)', outline: 'none' }} />
                  </label>
                ))}
              </div>
              {sel.type !== 'image' && <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 11, color: 'var(--ink-3)', fontWeight: 600, marginBottom: 6 }}>Font size <span style={{ float: 'right', fontFamily: 'var(--font-mono)', color: 'var(--ink-2)' }}>{sel.size}px</span></div>
                <input type="range" min={12} max={140} value={sel.size} onChange={(e) => upd({ size: +e.target.value })} style={{ width: '100%', accentColor: 'var(--brand)' }} />
                <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                  {(['Display', 'UI', 'Mono'] as const).map((ff) => <button key={ff} onClick={() => upd({ font: ff })} style={{ flex: 1, padding: '6px 0', borderRadius: 8, fontSize: 12, fontWeight: 600, border: `1px solid ${sel.font === ff ? 'var(--brand)' : 'var(--line)'}`, background: sel.font === ff ? 'color-mix(in oklab,var(--brand) 8%,var(--surface))' : 'var(--surface)', color: sel.font === ff ? 'var(--brand-ink)' : 'var(--ink-2)' }}>{ff}</button>)}
                </div>
              </div>}
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 11, color: 'var(--ink-3)', fontWeight: 600, marginBottom: 6 }}>Color</div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {['#E6197C', '#6B2BF2', '#0E7C66', '#D9480F', '#1D4ED8', '#1A151E'].map((c) => <button key={c} onClick={() => upd({ color: c })} style={{ width: 26, height: 26, borderRadius: 7, background: c, border: sel.color === c ? '2px solid var(--ink)' : '2px solid transparent', cursor: 'pointer' }} />)}
                </div>
              </div>
            </div>

            <div className="card" style={{ padding: 14 }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--ink-3)', marginBottom: 11 }}>Adapts across formats</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 10 }}>
                {RATIOS.slice(0, 4).map((pf) => {
                  const ps = Math.min(96 / pf.w, 120 / pf.h), pw = pf.w * ps, ph = pf.h * ps;
                  return (
                    <div key={pf.label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
                      <div style={{ position: 'relative', width: pw, height: ph, borderRadius: 4, overflow: 'hidden', background: '#1a151e' }}>
                        {layers.map((l) => <div key={l.id} style={{ position: 'absolute', left: l.x + '%', top: l.y + '%', width: l.w + '%', height: l.h + '%', background: l.color, borderRadius: 1, opacity: 0.9 }} />)}
                      </div>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 9, color: 'var(--ink-3)' }}>{pf.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
