import sharp from 'sharp';
import { autoFitFontSize, safeRect } from './layout.service.js';
import { createMeasureFunction } from './text.service.js';
import type { SafeZone } from '@poster/shared';

/**
 * Adaptive poster compositor — the server-side twin of the frontend PosterArt.
 * Renders one campaign row at any format's pixel ratio: type auto-scales, the
 * lockup re-anchors by orientation, and everything stays inside the safe zone.
 *
 * Implemented as an SVG layout rasterised by sharp. sharp ships prebuilt
 * binaries (libvips + pango/librsvg) so there is no native toolchain to build —
 * this installs and runs on any platform without node-gyp/Cairo.
 */

export type TemplateStyle = 'banner' | 'split' | 'spot' | 'mono';

export interface PosterRowData {
  slug: string;
  kicker: string;
  headline: string; // may contain \n
  sub: string;
  cta: string;
  badge?: string;
  logo: string;
  /** [accent, light-accent, deep-bg] */
  palette: [string, string, string];
  on?: string; // foreground color
}

export interface RenderOptions {
  width: number;
  height: number;
  style: TemplateStyle;
  safeZone: SafeZone;
}

const DEFAULT_SAFE: SafeZone = { top: 0, right: 0, bottom: 0, left: 0 };
const DISPLAY = 'Bricolage Grotesque, Hanken Grotesk, sans-serif';
const UI = 'Hanken Grotesk, system-ui, sans-serif';
const MONO = 'Space Mono, monospace';

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a: string, b: string, pct: number): string {
  const pa = hexRgb(a), pb = hexRgb(b), w = pct / 100;
  return `rgb(${Math.round(pa[0] * (1 - w) + pb[0] * w)},${Math.round(pa[1] * (1 - w) + pb[1] * w)},${Math.round(pa[2] * (1 - w) + pb[2] * w)})`;
}

function background(style: TemplateStyle, w: number, h: number, pal: [string, string, string]): { defs: string; rects: string } {
  const [c0, c1, c2] = pal;
  if (style === 'banner') {
    const r = Math.max(w, h) * 1.2;
    return {
      defs: `<radialGradient id="bg" gradientUnits="userSpaceOnUse" cx="${w * 0.78}" cy="${h * 0.08}" r="${r}">
        <stop offset="0" stop-color="${c0}"/><stop offset="0.38" stop-color="${mix(c0, c2, 55)}"/><stop offset="1" stop-color="${c2}"/>
      </radialGradient>`,
      rects: `<rect width="${w}" height="${h}" fill="url(#bg)"/>`,
    };
  }
  if (style === 'spot') {
    const r = Math.max(w, h);
    const orb = Math.min(w, h) * 0.46;
    return {
      defs: `<radialGradient id="bg" gradientUnits="userSpaceOnUse" cx="${w * 0.2}" cy="${h * 1.1}" r="${r}">
        <stop offset="0" stop-color="${c1}"/><stop offset="0.3" stop-color="${c0}"/><stop offset="0.7" stop-color="${mix(c0, c2, 60)}"/><stop offset="1" stop-color="${c2}"/>
      </radialGradient>
      <radialGradient id="orb" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="${c1}"/><stop offset="1" stop-color="${c0}"/></radialGradient>`,
      rects: `<rect width="${w}" height="${h}" fill="url(#bg)"/><circle cx="${w - orb * 0.6}" cy="${orb * 0.7}" r="${orb / 2}" fill="url(#orb)" opacity="0.92"/>`,
    };
  }
  if (style === 'split') {
    const orient = w / h > 1.25 ? 'land' : 'port';
    const band = orient === 'land'
      ? `<rect x="0" y="0" width="${w * 0.46}" height="${h}" fill="${c0}" opacity="0.96"/>`
      : `<rect x="0" y="${h * 0.54}" width="${w}" height="${h * 0.46}" fill="${c0}"/>`;
    return { defs: '', rects: `<rect width="${w}" height="${h}" fill="${c2}"/>${band}` };
  }
  // mono
  const inset = Math.min(w, h) * 0.04;
  return {
    defs: '',
    rects: `<rect width="${w}" height="${h}" fill="${c2}"/><rect x="${inset}" y="${inset}" width="${w - 2 * inset}" height="${h - 2 * inset}" fill="none" stroke="${c1}" stroke-opacity="0.5"/>`,
  };
}

/** Render a single poster to a PNG Buffer. */
export async function renderPoster(row: PosterRowData, opts: RenderOptions): Promise<Buffer> {
  const { width: w, height: h, style } = opts;
  const safe = opts.safeZone ?? DEFAULT_SAFE;
  const [c0, c1, c2] = row.palette;
  const on = row.on ?? '#ffffff';
  const ref = Math.min(w, h);
  const rect = safeRect(w, h, safe);
  const fg = style === 'mono' ? c1 : on;

  // type scale keyed off the shorter axis so wide banners stay legible
  const orient = w / h > 1.25 ? 'land' : w / h < 0.85 ? 'port' : 'sq';
  const usableW = rect.w * (orient === 'land' ? 0.74 : 1);
  // Dynamic text measurement using font-specific metrics (replaces 0.56em heuristic)
  const displayMeasure = createMeasureFunction(DISPLAY, 800);  // headline: Bricolage Grotesque, weight 800
  const headBase = ref * (orient === 'land' ? 0.135 : style === 'mono' ? 0.105 : 0.122);
  const headSize = autoFitFontSize(row.headline, usableW, headBase, displayMeasure, ref * 0.05);

  const t = {
    logo: Math.max(8, ref * 0.034),
    kicker: Math.max(7, ref * 0.034),
    head: headSize,
    sub: Math.max(8, ref * 0.04),
    cta: Math.max(9, ref * 0.043),
  };

  const bg = background(style, w, h, row.palette);
  const headLines = row.headline.split('\n');

  // layout anchored to template-default percentages (logo 7%, kicker 54%, head 60%, sub 81%, cta 90%)
  const x = rect.x;
  const logoY = rect.y + t.logo;
  const kickerY = h * 0.54 + t.kicker;
  let headY = h * 0.6 + t.head;
  const headBlock = headLines
    .map((l, i) => `<text x="${x}" y="${(headY + i * t.head * 0.98).toFixed(1)}" font-family="${DISPLAY}" font-weight="800" font-size="${t.head.toFixed(1)}" letter-spacing="${(-0.02 * t.head).toFixed(2)}" fill="${fg}">${esc(l)}</text>`)
    .join('');
  const subY = h * 0.81 + t.sub;
  const ctaY = h * 0.9;

  // CTA pill
  const ctaText = style === 'mono' ? `${row.cta} →` : row.cta;
  const ctaPadX = ref * 0.055;
  const monoMeasure = createMeasureFunction(MONO, 700);  // CTA in mono: weight 700
  const displayCtaMeasure = createMeasureFunction(DISPLAY, 800);  // CTA in display: weight 800
  const ctaMeasureFn = style === 'mono' ? monoMeasure : displayCtaMeasure;
  const ctaW = ctaMeasureFn(ctaText, t.cta) * 0.9 + ctaPadX * 2;
  const ctaH = t.cta + ref * 0.056;
  const ctaPill = style === 'mono'
    ? `<text x="${x}" y="${(ctaY + t.cta).toFixed(1)}" font-family="${MONO}" font-weight="700" font-size="${t.cta.toFixed(1)}" fill="${c1}">${esc(ctaText)}</text>
       <rect x="${x}" y="${(ctaY + t.cta * 1.3).toFixed(1)}" width="${monoMeasure(ctaText, t.cta) * 0.9}" height="${Math.max(1, ref * 0.006)}" fill="${c1}"/>`
    : `<rect x="${x}" y="${ctaY.toFixed(1)}" rx="${(ctaH / 2).toFixed(1)}" width="${ctaW.toFixed(1)}" height="${ctaH.toFixed(1)}" fill="${style === 'split' ? c2 : '#ffffff'}"/>
       <text x="${(x + ctaPadX).toFixed(1)}" y="${(ctaY + ctaH * 0.66).toFixed(1)}" font-family="${DISPLAY}" font-weight="800" font-size="${t.cta.toFixed(1)}" fill="${style === 'split' ? '#ffffff' : c2}">${esc(row.cta)}</text>`;

  // badge top-right
  const badge = row.badge && style !== 'mono'
    ? `<text x="${(rect.x + rect.w).toFixed(1)}" y="${(rect.y + t.head * 0.42).toFixed(1)}" text-anchor="end" font-family="${DISPLAY}" font-weight="800" font-size="${(t.head * 0.42).toFixed(1)}" fill="${on}" opacity="0.92">${esc(row.badge)}</text>`
    : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>${bg.defs}</defs>
  ${bg.rects}
  <text x="${x}" y="${logoY.toFixed(1)}" font-family="${DISPLAY}" font-weight="800" font-size="${t.logo.toFixed(1)}" letter-spacing="${(0.02 * t.logo).toFixed(2)}" fill="${fg}">${esc(row.logo)}</text>
  <text x="${x}" y="${kickerY.toFixed(1)}" font-family="${MONO}" font-weight="700" font-size="${t.kicker.toFixed(1)}" letter-spacing="${(0.18 * t.kicker).toFixed(2)}" fill="${fg}" opacity="0.82">${esc(row.kicker.toUpperCase())}</text>
  ${headBlock}
  <text x="${x}" y="${subY.toFixed(1)}" font-family="${UI}" font-weight="450" font-size="${t.sub.toFixed(1)}" fill="${on}" opacity="0.9">${esc(row.sub)}</text>
  ${ctaPill}
  ${badge}
</svg>`;

  return sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
}
