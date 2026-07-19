/* ===== Generate flow — template picker + format grid (API-driven) ===== */
import { Icon } from './Icon';
import { PosterArt } from './PosterArt';
import { SAMPLE, styleForTemplate, formatGroup, FORMAT_GROUPS, ratioLabel } from '../lib/data';
import type { SocialFormatDTO, TemplateDTO } from '../lib/api';

export function TemplatePicker({ templates, value, onChange }: {
  templates: TemplateDTO[]; value: string; onChange: (v: string) => void;
}) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'var(--gap)' }}>
      {templates.map((t) => {
        const sel = value === t.id;
        return (
          <button key={t.id} onClick={() => onChange(t.id)}
            style={{ textAlign: 'left', border: `1.5px solid ${sel ? 'var(--brand)' : 'var(--line)'}`, borderRadius: 'var(--radius)',
              background: sel ? 'color-mix(in oklab, var(--brand) 6%, var(--surface))' : 'var(--surface)', padding: 10, position: 'relative',
              boxShadow: sel ? '0 8px 22px color-mix(in oklab, var(--brand) 20%, transparent)' : 'var(--shadow-1)' }}>
            <div style={{ borderRadius: 11, overflow: 'hidden', height: 92, display: 'grid', placeItems: 'center', background: 'var(--paper-2)', marginBottom: 9 }}>
              <PosterArt campaign={SAMPLE} style={styleForTemplate(t.name)} w={1080} h={1080} box={{ w: 92, h: 92 }} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14, letterSpacing: '-.01em' }}>{t.name}</span>
              {sel && <span className="pill" style={{ background: 'var(--brand)', color: '#fff', height: 18, fontSize: 10 }}>Selected</span>}
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--ink-3)', marginTop: 2 }}>{t.currentVersion?.defaultFormats?.length ?? 0} default formats</div>
            <div style={{ position: 'absolute', top: 14, right: 14, width: 20, height: 20, borderRadius: '50%',
              border: `1.5px solid ${sel ? 'var(--brand)' : 'var(--line-2)'}`, background: sel ? 'var(--brand)' : 'transparent', display: 'grid', placeItems: 'center' }}>
              {sel && <Icon name="check" size={12} style={{ color: '#fff' }} sw={2.6} />}
            </div>
          </button>
        );
      })}
    </div>
  );
}

function MiniFormat({ f, selected, onToggle }: { f: SocialFormatDTO; selected: boolean; onToggle: () => void }) {
  return (
    <button onClick={onToggle} title={`${f.name} · ${f.width}×${f.height}`}
      style={{ border: `1.5px solid ${selected ? 'var(--brand)' : 'var(--line)'}`, borderRadius: 12, padding: 9, position: 'relative',
        background: selected ? 'color-mix(in oklab, var(--brand) 7%, var(--surface))' : 'var(--surface)',
        boxShadow: selected ? '0 6px 16px color-mix(in oklab, var(--brand) 16%, transparent)' : 'none' }}>
      <div style={{ height: 82, display: 'grid', placeItems: 'center', marginBottom: 7 }}>
        <PosterArt campaign={SAMPLE} style="banner" w={f.width} h={f.height} box={{ w: 116, h: 78 }} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
        <span style={{ fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.name}</span>
        {f.slug === 'whatsapp-status' && <span title="WhatsApp dispatch format" style={{ fontSize: 9.5, color: 'var(--ok)' }}>●</span>}
      </div>
      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 9.5, color: 'var(--ink-3)', marginTop: 1 }}>{f.width}×{f.height} · {ratioLabel(f.width, f.height)}</div>
      <span style={{ position: 'absolute', top: 8, right: 8, width: 19, height: 19, borderRadius: 6, border: `1.5px solid ${selected ? 'var(--brand)' : 'var(--line-2)'}`,
        background: selected ? 'var(--brand)' : 'var(--surface)', display: 'grid', placeItems: 'center' }}>
        {selected && <Icon name="check" size={11} style={{ color: '#fff' }} sw={2.8} />}
      </span>
    </button>
  );
}

export function FormatGrid({ formats, selected, toggle }: {
  formats: SocialFormatDTO[]; selected: string[]; toggle: (id: string) => void;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {FORMAT_GROUPS.map((g) => {
        const items = formats.filter((f) => formatGroup(f.platform) === g);
        if (!items.length) return null;
        return (
          <div key={g}>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--ink-3)', marginBottom: 8 }}>{g}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(132px, 1fr))', gap: 9 }}>
              {items.map((f) => (
                <MiniFormat key={f.id} f={f} selected={selected.includes(f.id)} onToggle={() => toggle(f.id)} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
