import type { SafeZone, TemplateLayer } from '@poster/shared';

/**
 * Pure layout math for the adaptive engine. Kept dependency-free and exported
 * so it can be unit-tested across ratios (see tests/layout.test.ts).
 *
 * Positions in a template are percentages, so one template renders correctly
 * across every ratio. This module resolves a layer to absolute pixels for a
 * given canvas, applies per-format overrides, and clamps to the safe zone.
 */

export interface ResolvedLayer {
  type: TemplateLayer['type'];
  x: number;
  y: number;
  w: number;
  h: number;
  font?: string;
  size?: number;
  color?: string;
  source?: string;
}

export interface SafeRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Absolute safe-zone rectangle (px) for a canvas. */
export function safeRect(canvasW: number, canvasH: number, sz: SafeZone): SafeRect {
  const left = (sz.left / 100) * canvasW;
  const right = (sz.right / 100) * canvasW;
  const top = (sz.top / 100) * canvasH;
  const bottom = (sz.bottom / 100) * canvasH;
  return { x: left, y: top, w: canvasW - left - right, h: canvasH - top - bottom };
}

/** Scale a font size by the canvas's shorter axis so wide banners stay legible. */
export function scaleFont(baseSize: number, baseW: number, baseH: number, canvasW: number, canvasH: number): number {
  const ref = Math.min(canvasW, canvasH) / Math.min(baseW, baseH);
  return Math.max(8, Math.round(baseSize * ref));
}

/**
 * Resolve a layer for a target format. Applies the format-slug override if one
 * exists, converts %→px, and clamps the box inside the safe zone.
 */
export function resolveLayer(
  layer: TemplateLayer,
  canvasW: number,
  canvasH: number,
  formatSlug: string,
  safe: SafeZone,
  baseW: number,
  baseH: number,
): ResolvedLayer {
  const ov = layer.overrides?.[formatSlug] ?? {};
  const xPct = ov.xPct ?? layer.xPct;
  const yPct = ov.yPct ?? layer.yPct;
  const wPct = ov.wPct ?? layer.wPct;
  const hPct = ov.hPct ?? layer.hPct;

  let x = (xPct / 100) * canvasW;
  let y = (yPct / 100) * canvasH;
  const w = (wPct / 100) * canvasW;
  const h = (hPct / 100) * canvasH;

  // keep the box inside the safe zone
  const rect = safeRect(canvasW, canvasH, safe);
  x = Math.min(Math.max(x, rect.x), rect.x + rect.w - w);
  y = Math.min(Math.max(y, rect.y), rect.y + rect.h - h);

  return {
    type: layer.type,
    x: Math.round(x),
    y: Math.round(y),
    w: Math.round(w),
    h: Math.round(h),
    font: layer.font,
    size: layer.size ? scaleFont(layer.size, baseW, baseH, canvasW, canvasH) : undefined,
    color: layer.color,
    source: layer.source,
  };
}

/**
 * Auto-fit text: shrink the font until the longest line fits the box width.
 * `measure` returns the rendered width of a string at a given font size
 * (an em-based glyph-width heuristic — see image.service.ts).
 */
export function autoFitFontSize(
  text: string,
  boxWidth: number,
  startSize: number,
  measure: (s: string, size: number) => number,
  minSize = 8,
): number {
  const longest = text.split('\n').reduce((a, b) => (b.length > a.length ? b : a), '');
  let size = startSize;
  while (size > minSize && measure(longest, size) > boxWidth) {
    size -= 1;
  }
  return size;
}

/** Resolve the output filename for a poster. */
export function posterFileName(slug: string, date: string, platformSlug: string): string {
  return `${slug}-${date}-${platformSlug}.png`;
}
