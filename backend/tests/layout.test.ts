import { describe, it, expect } from 'vitest';
import { resolveLayer, safeRect, scaleFont, autoFitFontSize, posterFileName } from '../src/services/layout.service.js';
import type { SafeZone, TemplateLayer } from '@poster/shared';

const SAFE: SafeZone = { top: 7, right: 7, bottom: 7, left: 7 };

describe('percentage-layer rendering across ratios', () => {
  const layer: TemplateLayer = { type: 'text', anchor: 'left', xPct: 50, yPct: 50, wPct: 20, hPct: 10, size: 40 };

  it('scales a layer position with the canvas (1:1 vs 9:16)', () => {
    const sq = resolveLayer(layer, 1080, 1080, 'instagram-square', SAFE, 1080, 1080);
    const story = resolveLayer(layer, 1080, 1920, 'instagram-story', SAFE, 1080, 1080);
    expect(sq.x).toBe(540);
    expect(story.x).toBe(540); // same width → same x
    expect(story.y).toBe(960); // 50% of 1920
  });

  it('applies a per-format override', () => {
    const withOverride: TemplateLayer = { ...layer, overrides: { 'instagram-story': { xPct: 10, yPct: 80 } } };
    const story = resolveLayer(withOverride, 1080, 1920, 'instagram-story', SAFE, 1080, 1080);
    expect(story.x).toBe(108);
    expect(story.y).toBe(Math.round(0.8 * 1920));
  });

  it('clamps boxes inside the safe zone', () => {
    const edge: TemplateLayer = { type: 'image', anchor: 'top-left', xPct: 99, yPct: 99, wPct: 20, hPct: 20 };
    const r = resolveLayer(edge, 1000, 1000, 'x', SAFE, 1000, 1000);
    const rect = safeRect(1000, 1000, SAFE);
    expect(r.x + r.w).toBeLessThanOrEqual(rect.x + rect.w + 1);
    expect(r.y + r.h).toBeLessThanOrEqual(rect.y + rect.h + 1);
  });

  it('keeps wide banners legible by scaling on the shorter axis', () => {
    const banner = scaleFont(40, 1080, 1080, 1600, 900); // landscape
    const square = scaleFont(40, 1080, 1080, 1080, 1080);
    expect(banner).toBeLessThan(square);
  });
});

describe('autoFitFontSize', () => {
  it('shrinks until the longest line fits', () => {
    const measure = (s: string, size: number) => s.length * size * 0.5;
    const size = autoFitFontSize('A very long headline here', 100, 80, measure, 8);
    expect(measure('A very long headline here', size)).toBeLessThanOrEqual(100);
  });
});

describe('posterFileName', () => {
  it('formats <slug>-<date>-<platform>.png', () => {
    expect(posterFileName('diwali-greeting', '2026-12-04', 'instagram-square')).toBe(
      'diwali-greeting-2026-12-04-instagram-square.png',
    );
  });
});
