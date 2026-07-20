/* UI configuration + presentation helpers. No business mock data lives here —
   all clients, formats, templates, posters, recipients, logs, etc. come from
   the API (see lib/api.ts). PosterArt is a rendering component and needs a
   campaign-shaped object; campaignFromSet() derives one from a PosterSet's
   stored variables, and SAMPLE is a neutral placeholder for decorative
   template/format thumbnails. */

import type { PosterSetDTO } from './api';

export type TemplateStyle = 'banner' | 'split' | 'spot' | 'mono';

export interface Campaign {
  slug: string;
  kicker: string;
  headline: string;
  sub: string;
  cta: string;
  badge: string;
  logo: string;
  pal: [string, string, string];
  on: string;
}

/** Left-hand workspace navigation (pure UI config, not data). */
export interface NavItem { id: string; label: string; icon: string; badge?: string; }
export const NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'grid' },
  { id: 'overview', label: 'Overview', icon: 'users' },
  { id: 'workspace', label: 'Marketing Workspace', icon: 'lightbulb' },
  { id: 'campaigns', label: 'Campaigns', icon: 'briefcase' },
  { id: 'ai', label: 'AI Studio', icon: 'sparkles' },
  { id: 'inspirations', label: 'Inspirations', icon: 'folder' },
  { id: 'generate', label: 'Generate', icon: 'bolt' },
  { id: 'posters', label: 'Posters', icon: 'images' },
  { id: 'templates', label: 'Templates', icon: 'layers' },
  { id: 'sheet', label: 'Sheet', icon: 'sheet' },
  { id: 'schedule', label: 'Schedule', icon: 'calendar' },
  { id: 'settings', label: 'Settings', icon: 'cog' },
  { id: 'logs', label: 'Logs', icon: 'list' },
];

/**
 * The columns the generator understands in a client's Google Sheet. Each row is
 * one poster idea. Column matching is case-insensitive and any listed alias
 * works (mirrors the backend's `pickCell` in generate.service.ts). Only
 * `headline` is really required — everything else has a sensible default.
 */
export interface SheetField {
  col: string;
  label: string;
  help: string;
  aliases?: string[];
  example: string;
  group: 'Schedule' | 'Content' | 'Style';
  required?: boolean;
}
export const SHEET_SCHEMA: SheetField[] = [
  // --- when / how it goes out ---
  { col: 'date', label: 'Send date', help: 'When to send (YYYY-MM-DD). Blank = not scheduled.', aliases: ['send date', 'scheduled'], example: '2026-06-15', group: 'Schedule' },
  { col: 'time', label: 'Send time', help: 'Time of day, 24h HH:MM. Defaults to 09:00.', aliases: ['send time'], example: '09:30', group: 'Schedule' },
  { col: 'frequency', label: 'Frequency', help: 'once · daily · weekly · monthly · yearly', aliases: ['repeat'], example: 'once', group: 'Schedule' },
  { col: 'caption', label: 'Caption', help: 'WhatsApp message text sent with the poster.', aliases: ['message', 'text'], example: '🎉 Big summer sale — up to 40% off!', group: 'Schedule' },
  // --- what's on the poster ---
  { col: 'headline', label: 'Headline', help: 'Main poster text. The one column you should always fill.', aliases: ['title', 'concept', 'idea'], example: 'Summer Sale\nup to 40% off', group: 'Content', required: true },
  { col: 'sub', label: 'Sub-headline', help: 'Supporting line under the headline.', aliases: ['subtitle', 'description', 'details', 'body'], example: 'Everything in store. Ends Sunday.', group: 'Content' },
  { col: 'kicker', label: 'Kicker', help: 'Small label above the headline.', aliases: ['tag', 'label', 'eyebrow'], example: 'Limited time', group: 'Content' },
  { col: 'cta', label: 'Call to action', help: 'Button text. Defaults to “Learn more”.', aliases: ['button'], example: 'Shop now', group: 'Content' },
  { col: 'badge', label: 'Badge', help: 'Corner badge — a discount or offer.', aliases: ['discount', 'offer'], example: '40%', group: 'Content' },
  { col: 'logo', label: 'Logo text', help: 'Brand wordmark on the poster.', aliases: ['brand'], example: 'NOVA', group: 'Content' },
  // --- colours (hex) ---
  { col: 'accent', label: 'Accent', help: 'Primary brand colour (hex).', aliases: ['color', 'primary'], example: '#E6197C', group: 'Style' },
  { col: 'accent_light', label: 'Accent (light)', help: 'Secondary / lighter accent (hex).', aliases: ['accentlight'], example: '#FF7AB6', group: 'Style' },
  { col: 'bg', label: 'Background', help: 'Background colour (hex).', aliases: ['background'], example: '#2A0A1B', group: 'Style' },
  { col: 'on', label: 'Text colour', help: 'Foreground/text colour (hex).', aliases: ['text_color', 'ink'], example: '#FFFFFF', group: 'Style' },
];

/** Recommended starter columns (a useful subset of the full schema). */
export const SHEET_STARTER: SheetField[] = SHEET_SCHEMA.filter((f) =>
  ['date', 'time', 'frequency', 'headline', 'sub', 'caption', 'cta', 'badge', 'accent', 'bg'].includes(f.col),
);

/** Neutral sample used only for decorative template/format thumbnails. */
export const SAMPLE: Campaign = {
  slug: 'sample', kicker: 'Limited time', headline: 'Summer Sale\nup to 40% off',
  sub: 'Everything in the store. Ends Sunday.', cta: 'Shop now', badge: '40%', logo: 'BRAND',
  pal: ['#E6197C', '#FF7AB6', '#2A0A1B'], on: '#fff',
};

/** Mirror of the backend's style derivation (templates have no explicit style). */
export function styleForTemplate(name: string): TemplateStyle {
  const n = name.toLowerCase();
  if (n.includes('split') || n.includes('editorial')) return 'split';
  if (n.includes('spot') || n.includes('gradient')) return 'spot';
  if (n.includes('mono') || n.includes('minimal')) return 'mono';
  return 'banner';
}

const PALETTE = ['#E6197C', '#6B2BF2', '#0E7C66', '#1D4ED8', '#D9480F', '#0891B2'];
/** Deterministic accent colour for a client (server has no colour field). */
export function clientColor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

/** Build a PosterArt campaign from a PosterSet's stored row variables. */
export function campaignFromSet(set: PosterSetDTO): Campaign {
  const v = (set.dataJson ?? {}) as Record<string, string>;
  return {
    slug: set.id,
    kicker: v.kicker || '',
    headline: v.headline || set.caption || 'Untitled',
    sub: v.sub || '',
    cta: v.cta || 'Learn more',
    badge: v.badge || '',
    logo: v.logo || 'BRAND',
    pal: [v.accent || clientColor(set.id), v.accentLight || '#FF7AB6', v.bg || '#2A0A1B'],
    on: v.on || '#fff',
  };
}

export function ratioLabel(w: number, h: number): string {
  const g = gcd(w, h);
  return `${w / g}:${h / g}`;
}
function gcd(a: number, b: number): number { return b ? gcd(b, a % b) : a; }

/** Platform groups for the format grid, in display order. */
export const FORMAT_GROUPS = ['Instagram', 'LinkedIn', 'Facebook', 'Other'];
export function formatGroup(platform: string): string {
  return FORMAT_GROUPS.includes(platform) ? platform : 'Other';
}
