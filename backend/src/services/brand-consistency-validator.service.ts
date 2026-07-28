/**
 * Brand Consistency Validator — Validate brand kit colors, fonts, and composition rules
 * Ensures on-brand generation and identifies harmony violations
 */
import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';

export interface ColorContrast {
  color1: string;
  color2: string;
  ratio: number;
  isAccessible: boolean; // WCAG AA standard >= 4.5:1
  level: 'fail' | 'aa' | 'aaa';
}

export interface FontPair {
  heading: string;
  body: string;
  compatibility: 'excellent' | 'good' | 'fair' | 'poor';
  reason: string;
}

export interface BrandHarmonyScore {
  overall: number; // 0-100
  colorHarmony: number;
  fontHarmony: number;
  tonalConsistency: number;
  visualBalance: number;
  suggestions: string[];
}

export interface BrandConsistencyReport {
  clientId: string;
  timestamp: Date;
  colorContrasts: ColorContrast[];
  fontPairs: FontPair[];
  harmonyScore: BrandHarmonyScore;
  violations: string[];
  warnings: string[];
}

export class BrandConsistencyValidator {
  /**
   * Validate entire brand kit for consistency
   */
  async validateBrandKit(clientId: string): Promise<BrandConsistencyReport> {
    const [palettes, fonts, tone] = await Promise.all([
      prisma.colorPalette.findMany({ where: { clientId, isActive: true } }),
      prisma.fontConfiguration.findMany({ where: { clientId, isActive: true } }),
      prisma.toneOfVoice.findUnique({ where: { clientId } }),
    ]);

    const colorContrasts = this.validateColorContrasts(palettes);
    const fontPairs = this.validateFontPairs(fonts);
    const harmonyScore = this.calculateHarmonyScore(colorContrasts, fontPairs, tone);

    const violations = this.identifyViolations(colorContrasts, fontPairs, harmonyScore);
    const warnings = this.identifyWarnings(colorContrasts, fontPairs, harmonyScore);

    logger.info('Brand consistency validation complete', {
      clientId,
      violations: violations.length,
      warnings: warnings.length,
      harmonyScore: harmonyScore.overall,
    });

    return {
      clientId,
      timestamp: new Date(),
      colorContrasts,
      fontPairs,
      harmonyScore,
      violations,
      warnings,
    };
  }

  /**
   * Validate color contrasts between primary + secondary, primary + text, etc.
   */
  private validateColorContrasts(palettes: any[]): ColorContrast[] {
    const contrasts: ColorContrast[] = [];

    for (const palette of palettes) {
      const colors = [
        { name: 'primary', hex: palette.primary },
        { name: 'secondary', hex: palette.secondary },
        { name: 'text', hex: palette.text },
        { name: 'background', hex: palette.background },
      ].filter(c => c.hex);

      for (let i = 0; i < colors.length; i++) {
        for (let j = i + 1; j < colors.length; j++) {
          const ratio = this.calculateContrastRatio(colors[i].hex, colors[j].hex);
          const isAccessible = ratio >= 4.5;
          let level: 'fail' | 'aa' | 'aaa';
          if (ratio >= 7) level = 'aaa';
          else if (ratio >= 4.5) level = 'aa';
          else level = 'fail';

          contrasts.push({
            color1: colors[i].hex,
            color2: colors[j].hex,
            ratio: Math.round(ratio * 100) / 100,
            isAccessible,
            level,
          });
        }
      }
    }

    return contrasts;
  }

  /**
   * Validate font pair compatibility
   */
  private validateFontPairs(fonts: any[]): FontPair[] {
    const compatibilityMatrix: Record<string, Record<string, 'excellent' | 'good' | 'fair' | 'poor'>> = {
      'Georgia': { 'Arial': 'good', 'Helvetica': 'good', 'Verdana': 'fair', 'Courier': 'poor' },
      'Arial': { 'Georgia': 'good', 'Courier': 'fair', 'Palatino': 'good', 'Times': 'fair' },
      'Helvetica': { 'Georgia': 'good', 'Courier': 'fair', 'Garamond': 'excellent', 'Times': 'poor' },
      'Times': { 'Arial': 'fair', 'Helvetica': 'poor', 'Trebuchet': 'good', 'Verdana': 'fair' },
      'Verdana': { 'Georgia': 'fair', 'Arial': 'excellent', 'Courier': 'fair', 'Trebuchet': 'good' },
      'Trebuchet': { 'Georgia': 'good', 'Times': 'good', 'Verdana': 'good', 'Palatino': 'fair' },
      'Courier': { 'Arial': 'fair', 'Helvetica': 'fair', 'Georgia': 'poor', 'Garamond': 'poor' },
      'Palatino': { 'Arial': 'good', 'Helvetica': 'good', 'Trebuchet': 'fair', 'Verdana': 'fair' },
      'Garamond': { 'Helvetica': 'excellent', 'Arial': 'good', 'Trebuchet': 'fair', 'Verdana': 'fair' },
    };

    const pairs: FontPair[] = [];
    for (const font of fonts) {
      const heading = font.headingFont;
      const body = font.bodyFont;

      const compat = compatibilityMatrix[heading]?.[body] || 'fair';
      const reason = this.getFontPairReason(heading, body, compat);

      pairs.push({
        heading,
        body,
        compatibility: compat,
        reason,
      });
    }

    return pairs;
  }

  /**
   * Calculate overall brand harmony score
   */
  private calculateHarmonyScore(
    contrasts: ColorContrast[],
    pairs: FontPair[],
    tone: any,
  ): BrandHarmonyScore {
    const suggestions: string[] = [];

    // Color harmony (all contrasts must pass WCAG AA)
    const colorPass = contrasts.filter(c => c.isAccessible).length;
    const colorHarmony = Math.round((colorPass / contrasts.length) * 100);
    if (colorHarmony < 80) suggestions.push('Improve color contrast for accessibility');

    // Font harmony (prefer excellent or good pairs)
    const fontPass = pairs.filter(p => ['excellent', 'good'].includes(p.compatibility)).length;
    const fontHarmony = Math.round((fontPass / pairs.length) * 100);
    if (fontHarmony < 80) suggestions.push('Improve font pair compatibility');

    // Tonal consistency (voice descriptors should align)
    let tonalConsistency = 70;
    if (tone?.descriptors?.length > 0 && tone?.tone?.length > 0) {
      tonalConsistency = 90;
    }
    if (!tone || tone.personality === 'professional' && tone.tone?.includes('playful')) {
      suggestions.push('Tone descriptors may conflict; ensure consistency');
      tonalConsistency = 60;
    }

    // Visual balance (rough heuristic)
    const visualBalance = 75;

    const overall = Math.round((colorHarmony + fontHarmony + tonalConsistency + visualBalance) / 4);

    return {
      overall,
      colorHarmony,
      fontHarmony,
      tonalConsistency,
      visualBalance,
      suggestions,
    };
  }

  /**
   * Identify critical violations
   */
  private identifyViolations(
    contrasts: ColorContrast[],
    pairs: FontPair[],
    score: BrandHarmonyScore,
  ): string[] {
    const violations: string[] = [];

    // WCAG AA failures (critical for accessibility)
    const failContrasts = contrasts.filter(c => c.level === 'fail');
    if (failContrasts.length > 0) {
      violations.push(`${failContrasts.length} color pairs fail WCAG AA contrast (ratio < 4.5:1)`);
    }

    // Poor font pairs
    const poorPairs = pairs.filter(p => p.compatibility === 'poor');
    if (poorPairs.length > 0) {
      violations.push(`${poorPairs.length} font pairs have poor compatibility`);
    }

    // Very low harmony score
    if (score.overall < 50) {
      violations.push('Overall brand harmony score is critically low (< 50)');
    }

    return violations;
  }

  /**
   * Identify warnings (non-critical issues)
   */
  private identifyWarnings(
    contrasts: ColorContrast[],
    pairs: FontPair[],
    score: BrandHarmonyScore,
  ): string[] {
    const warnings: string[] = [];

    // WCAG AA passes but AAA fails
    const aaWarnings = contrasts.filter(c => c.level === 'aa');
    if (aaWarnings.length > 0) {
      warnings.push(`${aaWarnings.length} color pairs pass WCAG AA but fail AAA (consider improving)`);
    }

    // Fair font pairs
    const fairPairs = pairs.filter(p => p.compatibility === 'fair');
    if (fairPairs.length > 0) {
      warnings.push(`${fairPairs.length} font pairs have fair compatibility (consider alternatives)`);
    }

    // Low harmony score
    if (score.overall < 75) {
      warnings.push(`Brand harmony score is moderate (${score.overall}); consider refinements`);
    }

    return warnings;
  }

  /**
   * Private: Calculate contrast ratio using WCAG formula
   */
  private calculateContrastRatio(hex1: string, hex2: string): number {
    const rgb1 = this.hexToRgb(hex1);
    const rgb2 = this.hexToRgb(hex2);

    const l1 = this.getRelativeLuminance(rgb1);
    const l2 = this.getRelativeLuminance(rgb2);

    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);

    return (lighter + 0.05) / (darker + 0.05);
  }

  /**
   * Private: Convert hex to RGB
   */
  private hexToRgb(hex: string): { r: number; g: number; b: number } {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result
      ? {
          r: parseInt(result[1], 16) / 255,
          g: parseInt(result[2], 16) / 255,
          b: parseInt(result[3], 16) / 255,
        }
      : { r: 0, g: 0, b: 0 };
  }

  /**
   * Private: Get relative luminance (WCAG formula)
   */
  private getRelativeLuminance(rgb: { r: number; g: number; b: number }): number {
    const adjust = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

    const r = adjust(rgb.r);
    const g = adjust(rgb.g);
    const b = adjust(rgb.b);

    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  /**
   * Private: Get reason for font pair compatibility
   */
  private getFontPairReason(heading: string, body: string, compat: string): string {
    const reasons: Record<string, string> = {
      excellent: 'Perfect complement; high visual harmony',
      good: 'Compatible; works well together',
      fair: 'Can work; consider alternatives for better harmony',
      poor: 'Not recommended; consider changing one font',
    };

    return reasons[compat] || 'Unknown compatibility';
  }
}

export const brandConsistencyValidator = new BrandConsistencyValidator();
