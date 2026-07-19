/* ===== Shared UI primitives for workspace views ===== */
import type { CSSProperties, ReactNode } from 'react';
import { Icon } from './Icon';

export const STATUS_META: Record<string, { c: string; label: string }> = {
  sent: { c: 'var(--status-success)', label: 'Sent' },
  ok: { c: 'var(--status-success)', label: 'OK' },
  up: { c: 'var(--status-success)', label: 'Operational' },
  delivered: { c: 'var(--status-success)', label: 'Delivered' },
  queued: { c: 'var(--status-processing)', label: 'Queued' },
  scheduled: { c: 'var(--brand-primary)', label: 'Scheduled' },
  pending: { c: 'var(--status-warning)', label: 'Pending' },
  busy: { c: 'var(--status-warning)', label: 'Busy' },
  warn: { c: 'var(--status-warning)', label: 'Degraded' },
  nochange: { c: 'var(--text-tertiary)', label: 'No change' },
  skipped: { c: 'var(--text-tertiary)', label: 'Skipped' },
  failed: { c: 'var(--status-error)', label: 'Failed' },
  error: { c: 'var(--status-error)', label: 'Error' },
};

export function StatusPill({ status }: { status: string }) {
  const m = STATUS_META[status] || { c: 'var(--text-tertiary)', label: status };
  return (
    <span className="pill" style={{ background: `color-mix(in oklab, ${m.c} 12%, transparent)`, color: m.c, borderRadius: 'var(--radius-sm)', padding: '6px 10px', fontSize: 12, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: m.c, flex: 'none' }} />
      {m.label}
    </span>
  );
}

export function Page({ children }: { children: ReactNode }) {
  return <div className="scroll-area" style={{ padding: 'var(--pad)' }}>
    <div style={{ maxWidth: 1180, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 'var(--pad)' }}>{children}</div>
  </div>;
}

export function PageHead({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 28, letterSpacing: '-.025em', lineHeight: 1.05, color: 'var(--text-primary)' }}>{title}</h1>
        {sub && <div style={{ fontSize: 14, color: 'var(--text-tertiary)', marginTop: 6 }}>{sub}</div>}
      </div>
      {actions && <div style={{ display: 'flex', gap: 10, flex: 'none' }}>{actions}</div>}
    </div>
  );
}

export function Kpi({ label, value, unit, delta, accent, spark, sparkColor }: {
  label: string; value: ReactNode; unit?: string; delta?: string; accent?: string; spark?: number[]; sparkColor?: string;
}) {
  return (
    <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--text-tertiary)', fontWeight: 600 }}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 30, letterSpacing: '-.02em', color: accent || 'var(--text-primary)' }}>{value}</span>
        {unit && <span style={{ fontSize: 14, color: 'var(--text-tertiary)', fontWeight: 600 }}>{unit}</span>}
        {delta && <span style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 700, color: delta[0] === '+' ? 'var(--status-success)' : delta[0] === '−' ? 'var(--status-error)' : 'var(--text-tertiary)' }}>{delta}</span>}
      </div>
      {spark && <Sparkline data={spark} color={sparkColor || 'var(--brand-primary)'} />}
    </div>
  );
}

let sparkId = 0;
export function Sparkline({ data, color = 'var(--brand-primary)', h = 34 }: { data: number[]; color?: string; h?: number }) {
  const max = Math.max(...data, 1), min = Math.min(...data);
  const w = 100;
  const pts = data.map((d, i) => [(i / (data.length - 1)) * w, h - 4 - ((d - min) / (max - min || 1)) * (h - 8)]);
  const path = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const area = path + ` L${w} ${h} L0 ${h} Z`;
  const gid = 'sg' + (sparkId++);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ width: '100%', height: h, display: 'block' }}>
      <defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={color} stopOpacity=".26" /><stop offset="1" stopColor={color} stopOpacity="0" />
      </linearGradient></defs>
      <path d={area} fill={`url(#${gid})`} />
      <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '12px 0' }}>{children}</div>;
}

type Opt = string | { value: string; label: string };
export function Segmented({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: Opt[] }) {
  return (
    <div style={{ display: 'inline-flex', background: 'var(--background-secondary-subtle)', border: '1px solid var(--border-default)', borderRadius: 'var(--radius-sm)', padding: 3, gap: 2 }}>
      {options.map((o) => {
        const val = typeof o === 'string' ? o : o.value, lab = typeof o === 'string' ? o : o.label;
        const on = val === value;
        return <button key={val} onClick={() => onChange(val)} style={{ padding: '6px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 600, textTransform: 'capitalize',
          background: on ? 'var(--background-surface)' : 'transparent', color: on ? 'var(--text-primary)' : 'var(--text-tertiary)', boxShadow: on ? 'var(--shadow-sm)' : 'none', border: 'none', cursor: 'pointer', transition: 'all 150ms ease' }}>{lab}</button>;
      })}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div style={{ position: 'relative', minWidth: 200, flex: '0 1 280px' }}>
      <span style={{ position: 'absolute', left: 11, top: 10, color: 'var(--text-tertiary)' }}><Icon name="search" size={16} /></span>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder || 'Search…'}
        style={{ width: '100%', height: 38, paddingLeft: 34, paddingRight: 12, borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-default)', background: 'var(--background-surface)', color: 'var(--text-primary)', fontSize: 13.5, outline: 'none', transition: 'all 150ms ease' }} />
    </div>
  );
}

export function Toggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <span onClick={onClick} style={{ width: 36, height: 21, borderRadius: 20, background: on ? 'var(--brand-primary)' : 'var(--border-default)', position: 'relative', transition: 'background .15s ease', flex: 'none', cursor: 'pointer', display: 'inline-block' }}>
      <span style={{ position: 'absolute', top: 2, left: on ? 17 : 2, width: 17, height: 17, borderRadius: '50%', background: 'var(--background-surface)', transition: 'left .15s ease', boxShadow: 'var(--shadow-sm)' }} />
    </span>
  );
}

export function Avatar({ name, color, size = 32 }: { name: string; color?: string; size?: number }) {
  const initials = name.split(' ').map((w) => w[0]).slice(0, 2).join('');
  return <div style={{ width: size, height: size, borderRadius: size > 30 ? 'var(--radius-sm)' : 7, background: color || 'var(--brand-primary)', color: 'var(--text-inverse)', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: size * 0.4, fontFamily: 'var(--font-display)', flex: 'none' }}>{initials}</div>;
}

export function Card({ title, sub, right, children, pad = 18, style }: {
  title?: string; sub?: string; right?: ReactNode; children?: ReactNode; pad?: number; style?: CSSProperties;
}) {
  return (
    <div className="card" style={{ padding: pad, ...style }}>
      {(title || right) && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <div style={{ minWidth: 0 }}>
            {title && <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 16, letterSpacing: '-.01em', color: 'var(--text-primary)' }}>{title}</div>}
            {sub && <div style={{ fontSize: 12.5, color: 'var(--text-tertiary)', marginTop: 2 }}>{sub}</div>}
          </div>
          {right && <div style={{ marginLeft: 'auto' }}>{right}</div>}
        </div>
      )}
      {children}
    </div>
  );
}

export function Ring({ pct, size = 60, sw = 7, color = 'var(--brand-primary)', label }: {
  pct: number; size?: number; sw?: number; color?: string; label?: ReactNode;
}) {
  const r = (size - sw) / 2, c = 2 * Math.PI * r;
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border-default)" strokeWidth={sw} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: size * 0.22, color: 'var(--text-primary)' }}>{label != null ? label : Math.round(pct * 100) + '%'}</div>
    </div>
  );
}

export function thS({ w, a }: { w?: number; a?: string } = {}): CSSProperties {
  return { padding: '11px 14px', fontFamily: 'var(--font-mono)', fontSize: 10.5, letterSpacing: '.1em', textTransform: 'uppercase', color: 'var(--text-tertiary)', fontWeight: 700, width: w, textAlign: (a as never) || 'left' };
}
export function tdS(): CSSProperties {
  return { padding: '10px 14px', verticalAlign: 'middle', color: 'var(--text-primary)' };
}

export type ToastFn = (msg: string) => void;
