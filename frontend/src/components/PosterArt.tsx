/* ===== PosterArt — adaptive multi-format poster renderer =====
   Renders one poster presentation at any format's pixel ratio, scaled to fit `box`.
   Demonstrates the "redraw per ratio" adaptive engine: type auto-scales,
   lockup re-anchors by orientation, safe-zone respected.            */
import type { PosterPresentation, TemplateStyle } from '../lib/data';

function fitScale(w: number, h: number, box: { w: number; h: number }) {
  return Math.min(box.w / w, box.h / h);
}

export interface PosterArtProps {
  campaign: PosterPresentation;
  style?: TemplateStyle;
  w: number;
  h: number;
  box: { w: number; h: number };
  showSafe?: boolean;
  rendering?: boolean;
}

export function PosterArt({ campaign: c, style = 'banner', w, h, box, showSafe = false, rendering = false }: PosterArtProps) {
  const scale = fitScale(w, h, box);
  const fw = w * scale, fh = h * scale;
  const ref = Math.min(fw, fh);
  const ratio = fw / fh;
  const orient = ratio > 1.25 ? 'land' : ratio < 0.85 ? 'port' : 'sq';
  const [c0, c1, c2] = c.pal;
  const on = c.on || '#fff';

  const padX = fw * (orient === 'land' ? 0.06 : 0.075);
  const padY = fh * (orient === 'land' ? 0.085 : 0.07);

  const headLines0 = c.headline.split('\n');
  const usableW = (fw - 2 * padX) * (orient === 'land' ? 0.74 : 1);
  const maxChars = Math.max(1, ...headLines0.map((l) => l.length));
  const headBase = ref * (orient === 'land' ? 0.135 : style === 'mono' ? 0.105 : 0.122);
  const headSize = Math.max(ref * 0.05, Math.min(headBase, usableW / (maxChars * 0.57)));

  const t = {
    kicker: Math.max(7, ref * 0.034),
    head: headSize,
    sub: Math.max(8, ref * 0.04),
    cta: Math.max(9, ref * 0.043),
    logo: Math.max(8, ref * 0.034),
  };

  let bg: string;
  if (style === 'banner') {
    bg = `radial-gradient(120% 120% at 78% 8%, ${c0} 0%, ${mix(c0, c2, 55)} 38%, ${c2} 100%)`;
  } else if (style === 'split') {
    bg = c2;
  } else if (style === 'spot') {
    bg = `radial-gradient(90% 80% at 20% 110%, ${c1} -10%, ${c0} 30%, ${mix(c0, c2, 60)} 70%, ${c2} 100%)`;
  } else {
    bg = c2;
  }

  const alignEnd = style === 'spot' || style === 'split';
  const contentJustify = style === 'mono' ? 'flex-start' : alignEnd ? 'flex-end' : orient === 'land' ? 'center' : 'flex-end';

  const headLines = headLines0;
  const tiny = ref < 134;
  const micro = ref < 92;

  return (
    <div style={{
      position: 'relative', width: fw, height: fh, borderRadius: Math.max(4, ref * 0.018),
      overflow: 'hidden', background: bg, color: on, flex: 'none',
      boxShadow: '0 10px 34px rgba(20,12,28,.22)', fontFamily: 'var(--font-ui)',
    }}>
      <div style={{ position: 'absolute', inset: 0, opacity: style === 'mono' ? 0 : 0.5,
        background: `radial-gradient(${fw * 0.5}px ${fw * 0.5}px at 92% 96%, ${withA(c1, 0.5)}, transparent 70%)`, mixBlendMode: 'screen' }} />

      {style === 'split' && (
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: orient === 'land' ? '100%' : '46%',
          width: orient === 'land' ? '46%' : '100%', background: c0, opacity: orient === 'land' ? 0.96 : 1 }} />
      )}
      {style === 'mono' && (
        <div style={{ position: 'absolute', inset: padY * 0.55, border: `1px solid ${withA(c1, 0.5)}`, borderRadius: ref * 0.01 }} />
      )}
      {style === 'spot' && (
        <div style={{ position: 'absolute', width: ref * 0.46, height: ref * 0.46, right: padX * 0.4, top: padY * 0.5,
          borderRadius: '50%', background: `radial-gradient(circle at 35% 30%, ${withA('#fff', 0.85)}, ${c1} 45%, ${c0} 100%)`,
          boxShadow: `0 ${ref * 0.04}px ${ref * 0.1}px ${withA(c0, 0.5)}`, opacity: 0.92 }} />
      )}

      {c.badge && style !== 'mono' && !tiny && (
        <div style={{ position: 'absolute', top: padY, right: padX, fontFamily: 'var(--font-display)', fontWeight: 800,
          fontSize: t.head * 0.42, lineHeight: 0.85, color: on, opacity: 0.92,
          background: style === 'split' ? 'transparent' : withA('#fff', 0.14), padding: `${ref * 0.018}px ${ref * 0.03}px`,
          borderRadius: ref * 0.5, backdropFilter: 'blur(4px)' }}>{c.badge}</div>
      )}

      <div style={{ position: 'absolute', inset: 0, padding: `${padY}px ${padX}px`, display: 'flex', flexDirection: 'column',
        justifyContent: contentJustify, gap: tiny ? ref * 0.02 : ref * 0.03, zIndex: 2 }}>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: t.kicker, letterSpacing: tiny ? '.08em' : '.18em', textTransform: 'uppercase',
          fontWeight: 700, opacity: 0.82, color: style === 'mono' ? c1 : on }}>{c.kicker}</div>
        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: t.head, lineHeight: 0.96,
          letterSpacing: '-.02em', textWrap: 'balance' as never, maxWidth: orient === 'land' ? '72%' : '100%',
          color: style === 'mono' ? c1 : on }}>
          {headLines.map((l, i) => <div key={i} style={{ whiteSpace: 'nowrap' }}>{l}</div>)}
        </div>
        {!tiny && <div style={{ fontSize: t.sub, opacity: 0.9, maxWidth: orient === 'land' ? '60%' : '92%', lineHeight: 1.25,
          color: style === 'mono' ? withA(c1, 0.85) : on, fontWeight: 450 }}>{c.sub}</div>}
        {!micro && <div style={{ display: 'flex', alignItems: 'center', gap: ref * 0.03, marginTop: ref * 0.02 }}>
          {style === 'mono' ? (
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: t.cta, fontWeight: 700, color: c1, whiteSpace: 'nowrap',
              borderBottom: `${Math.max(1, ref * 0.006)}px solid ${c1}`, paddingBottom: ref * 0.01 }}>{c.cta} →</span>
          ) : (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: ref * 0.02, background: style === 'split' ? c2 : '#fff',
              color: style === 'split' ? '#fff' : c2 || '#1a151e', fontWeight: 800, fontSize: t.cta,
              padding: `${ref * 0.028}px ${ref * 0.055}px`, borderRadius: ref * 0.5, fontFamily: 'var(--font-display)',
              letterSpacing: '-.01em', whiteSpace: 'nowrap' }}>{c.cta}</span>
          )}
        </div>}
      </div>

      <div style={{ position: 'absolute', left: padX, top: padY, display: 'flex', alignItems: 'center', gap: ref * 0.022, zIndex: 3,
        opacity: style === 'mono' ? 0.9 : 0.95 }}>
        <div style={{ width: ref * 0.06, height: ref * 0.06, borderRadius: ref * 0.014, background: style === 'mono' ? c1 : on,
          display: 'grid', placeItems: 'center' }}>
          <div style={{ width: ref * 0.026, height: ref * 0.026, borderRadius: ref * 0.006, background: style === 'mono' ? c2 : c0 }} />
        </div>
        <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: t.logo, letterSpacing: '.02em',
          color: style === 'mono' ? c1 : on }}>{c.logo}</span>
      </div>

      {showSafe && (
        <div style={{ position: 'absolute', left: padX, top: padY, right: padX, bottom: padY, zIndex: 5,
          border: `1px dashed ${withA('#fff', 0.6)}`, borderRadius: ref * 0.012, pointerEvents: 'none' }}>
          <span style={{ position: 'absolute', top: -ref * 0.05, left: 0, fontFamily: 'var(--font-mono)', fontSize: Math.max(7, ref * 0.026),
            color: '#fff', background: 'rgba(0,0,0,.35)', padding: '1px 5px', borderRadius: 3, letterSpacing: '.1em' }}>SAFE ZONE</span>
        </div>
      )}

      {rendering && (
        <div style={{ position: 'absolute', inset: 0, zIndex: 8, background: `linear-gradient(105deg, transparent 35%, ${withA('#fff', 0.22)} 50%, transparent 65%)`,
          backgroundSize: '200% 100%', animation: 'shimmer 1.1s linear infinite' }} />
      )}
    </div>
  );
}

function withA(hex: string, a: number) {
  if (hex[0] !== '#') return hex;
  const n = parseInt(hex.slice(1).length === 3 ? hex.slice(1).split('').map((x) => x + x).join('') : hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function mix(a: string, b: string, pct: number) {
  const pa = hexRgb(a), pb = hexRgb(b), w = pct / 100;
  return `rgb(${Math.round(pa[0] * (1 - w) + pb[0] * w)},${Math.round(pa[1] * (1 - w) + pb[1] * w)},${Math.round(pa[2] * (1 - w) + pb[2] * w)})`;
}
function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
