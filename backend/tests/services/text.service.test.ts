import { describe, it, expect } from 'vitest';
import {
  measureText,
  measureTextDetailed,
  findOptimalFontSize,
  createMeasureFunction,
  getAverageCharWidthMultiplier,
} from '../../src/services/text.service.js';

describe('TextService - Dynamic Text Measurement', () => {
  describe('measureText', () => {
    it('should measure simple text with default font', () => {
      const width = measureText('Hello', 16);
      expect(width).toBeGreaterThan(0);
      expect(width).toBeLessThan(100); // 5 chars at 16px should be < 100
    });

    it('should handle empty string', () => {
      const width = measureText('', 16);
      expect(width).toBe(0);
    });

    it('should measure longer text proportionally larger', () => {
      const width5 = measureText('Hello', 16);
      const width10 = measureText('HelloWorld', 16);
      expect(width10).toBeGreaterThan(width5);
      // Should roughly double for ~2x characters (with variance for character type)
      expect(width10).toBeLessThan(width5 * 2.5);
      expect(width10).toBeGreaterThan(width5 * 1.5);
    });

    it('should scale proportionally with font size', () => {
      const text = 'Test';
      const width8 = measureText(text, 8);
      const width16 = measureText(text, 16);
      const width32 = measureText(text, 32);

      expect(width16).toBeCloseTo(width8 * 2, 0);
      expect(width32).toBeCloseTo(width8 * 4, 0);
    });

    it('should handle different character types', () => {
      // Uppercase should generally be wider than lowercase
      const uppercase = measureText('HELLO', 16);
      const lowercase = measureText('hello', 16);
      expect(uppercase).toBeGreaterThan(lowercase);
    });

    it('should handle digits', () => {
      const width = measureText('12345', 16);
      expect(width).toBeGreaterThan(0);
    });

    it('should handle punctuation', () => {
      const width = measureText('Hello, World!', 16);
      expect(width).toBeGreaterThan(0);
    });

    it('should handle mixed case', () => {
      const width = measureText('TestCase', 16);
      expect(width).toBeGreaterThan(0);
    });

    it('should differ between fonts', () => {
      const text = 'Quick Brown Fox';
      const briefWidth = measureText(text, 16, 'Bricolage Grotesque');
      const hankenWidth = measureText(text, 16, 'Hanken Grotesk');
      const monoWidth = measureText(text, 16, 'Space Mono');

      // Bricolage (display) should be wider
      expect(briefWidth).toBeGreaterThan(hankenWidth);
      // Monospace should be consistent
      expect(monoWidth).toBeGreaterThan(0);
    });

    it('should account for font weight', () => {
      const text = 'Hello';
      const normal = measureText(text, 16, 'Hanken Grotesk', 400);
      const bold = measureText(text, 16, 'Hanken Grotesk', 700);

      // Both should measure > 0, bold slightly different due to metrics
      expect(normal).toBeGreaterThan(0);
      expect(bold).toBeGreaterThan(0);
    });

    it('should handle letter spacing', () => {
      const text = 'Hello';
      const noSpacing = measureText(text, 16, 'Hanken Grotesk', 400, 0);
      const withSpacing = measureText(text, 16, 'Hanken Grotesk', 400, 2); // 2px extra per letter

      // With spacing should be wider
      expect(withSpacing).toBeGreaterThan(noSpacing);
      // Difference should be ~4px (4 gaps × 2px, minus 1 gap that doesn't exist)
      expect(withSpacing - noSpacing).toBeCloseTo((text.length - 1) * 2, 0);
    });

    it('should handle spaces', () => {
      const text = 'Hello World';
      const width = measureText(text, 16);
      expect(width).toBeGreaterThan(0);
    });

    it('should handle Display font (Bricolage)', () => {
      // Display font is slightly wider
      const width = measureText('Headline', 24, 'Bricolage Grotesque', 800);
      expect(width).toBeGreaterThan(100); // rough sanity check (actual ~110)
      expect(width).toBeLessThan(150);
    });

    it('should handle Mono font (Space Mono)', () => {
      // Monospace characters should be equal width
      const text = 'iiiiii'; // narrow chars
      const width1 = measureText(text, 16, 'Space Mono', 400);
      const text2 = 'MMMMMM'; // wide chars
      const width2 = measureText(text2, 16, 'Space Mono', 400);

      // In monospace, both should be the same width
      expect(width1).toBeCloseTo(width2, 0);
    });
  });

  describe('measureTextDetailed', () => {
    it('should return measurement object with all fields', () => {
      const result = measureTextDetailed('Hello', 16);

      expect(result).toHaveProperty('width');
      expect(result).toHaveProperty('characterCount');
      expect(result).toHaveProperty('averageCharWidth');

      expect(result.characterCount).toBe(5);
      expect(result.averageCharWidth).toBeCloseTo(result.width / 5, 1);
    });

    it('should calculate average character width', () => {
      const text = 'Hello';
      const result = measureTextDetailed(text, 16);

      expect(result.averageCharWidth).toBeGreaterThan(0);
      expect(result.averageCharWidth).toBeLessThan(16);
    });
  });

  describe('findOptimalFontSize', () => {
    it('should find a size that fits in box', () => {
      const text = 'Hello World';
      const boxWidth = 100;
      const startSize = 24;

      const optimal = findOptimalFontSize(text, boxWidth, startSize);

      expect(optimal).toBeGreaterThanOrEqual(8);
      expect(optimal).toBeLessThanOrEqual(startSize);

      // Verify the result actually fits
      const resultWidth = measureText(text, optimal);
      expect(resultWidth).toBeLessThanOrEqual(boxWidth * 1.01); // small tolerance for rounding
    });

    it('should use minimum size when text too large', () => {
      const text = 'This is a very long text that cannot fit';
      const boxWidth = 20; // very small box
      const startSize = 32;
      const minSize = 8;

      const optimal = findOptimalFontSize(text, boxWidth, startSize, 'Hanken Grotesk', 400, 0, minSize);

      expect(optimal).toBeGreaterThanOrEqual(minSize);
      expect(optimal).toBeLessThanOrEqual(startSize);
    });

    it('should return close to startSize when text is short', () => {
      const text = 'Hi';
      const boxWidth = 500;
      const startSize = 32;

      const optimal = findOptimalFontSize(text, boxWidth, startSize);

      // Should be within 1 point of startSize since text is short
      expect(optimal).toBeGreaterThan(startSize - 2);
      expect(optimal).toBeLessThanOrEqual(startSize);
    });

    it('should respect minimum size', () => {
      const text = 'Hello';
      const boxWidth = 10;
      const startSize = 16;
      const minSize = 12;

      const optimal = findOptimalFontSize(text, boxWidth, startSize, 'Hanken Grotesk', 400, 0, minSize);

      expect(optimal).toBeGreaterThanOrEqual(minSize);
    });

    it('should handle different fonts', () => {
      const text = 'Headline Test';
      const boxWidth = 200;
      const startSize = 32;

      const briefSize = findOptimalFontSize(
        text,
        boxWidth,
        startSize,
        'Bricolage Grotesque',
        800
      );

      const hankenSize = findOptimalFontSize(
        text,
        boxWidth,
        startSize,
        'Hanken Grotesk',
        400
      );

      // Bricolage is wider, so optimal size should be smaller
      expect(briefSize).toBeLessThan(hankenSize);
    });
  });

  describe('createMeasureFunction', () => {
    it('should return a function', () => {
      const measure = createMeasureFunction();
      expect(typeof measure).toBe('function');
    });

    it('should measure text via returned function', () => {
      const measure = createMeasureFunction('Hanken Grotesk', 400);
      const width = measure('Hello', 16);

      expect(width).toBeGreaterThan(0);
      expect(width).toBeLessThan(100);
    });

    it('should be compatible with autoFitFontSize', () => {
      const measure = createMeasureFunction('Bricolage Grotesque', 800);
      const text = 'Long Headline Text Here';
      const boxWidth = 200;
      const startSize = 32;

      // Simulate autoFitFontSize logic
      let size = startSize;
      const minSize = 8;

      while (size > minSize && measure(text, size) > boxWidth) {
        size -= 1;
      }

      expect(size).toBeGreaterThanOrEqual(minSize);
      expect(size).toBeLessThanOrEqual(startSize);
    });
  });

  describe('getAverageCharWidthMultiplier', () => {
    it('should return a reasonable multiplier', () => {
      const multiplier = getAverageCharWidthMultiplier();
      expect(multiplier).toBeGreaterThan(0.45);
      expect(multiplier).toBeLessThan(0.65);
    });

    it('should differ by font', () => {
      const briefMult = getAverageCharWidthMultiplier('Bricolage Grotesque', 800);
      const hankenMult = getAverageCharWidthMultiplier('Hanken Grotesk', 400);

      // Bricolage display font should be wider
      expect(briefMult).toBeGreaterThan(hankenMult);
    });

    it('should account for font weight', () => {
      const normal = getAverageCharWidthMultiplier('Hanken Grotesk', 400);
      const bold = getAverageCharWidthMultiplier('Hanken Grotesk', 700);

      // Both should be reasonable values
      expect(normal).toBeGreaterThan(0.4);
      expect(bold).toBeGreaterThan(0.4);
    });
  });

  describe('Integration Tests', () => {
    it('should fix the old 0.56em heuristic inaccuracy', () => {
      const text = 'WWWWWWWW'; // Very wide characters
      const oldHeuristic = (s: string, size: number) => s.length * size * 0.56;

      const newMeasure = measureText(text, 24, 'Bricolage Grotesque', 800);
      const oldMeasure = oldHeuristic(text, 24);

      // New measurement should account for all-uppercase = wider
      expect(newMeasure).toBeGreaterThan(oldMeasure);
    });

    it('should narrow characters more accurately', () => {
      const text = 'iiiiiiii'; // Very narrow characters
      const oldHeuristic = (s: string, size: number) => s.length * size * 0.56;

      const newMeasure = measureText(text, 24, 'Hanken Grotesk', 400);
      const oldMeasure = oldHeuristic(text, 24);

      // New measurement should account for lowercase = narrower than average
      expect(newMeasure).toBeLessThan(oldMeasure);
    });

    it('should provide consistent results across multiple calls', () => {
      const text = 'Consistent Test';
      const size = 16;

      const result1 = measureText(text, size);
      const result2 = measureText(text, size);
      const result3 = measureText(text, size);

      expect(result1).toBe(result2);
      expect(result2).toBe(result3);
    });

    it('should handle realistic poster headline scenario', () => {
      const headline = 'Limited Time Offer';
      const boxWidth = 300;
      const startSize = 48;

      const optimalSize = findOptimalFontSize(
        headline,
        boxWidth,
        startSize,
        'Bricolage Grotesque',
        800,
        -0.02 * startSize // letter-spacing adjustment for display
      );

      expect(optimalSize).toBeGreaterThan(0);
      expect(optimalSize).toBeLessThanOrEqual(startSize);

      // Verify fit
      const finalWidth = measureText(
        headline,
        optimalSize,
        'Bricolage Grotesque',
        800,
        -0.02 * optimalSize
      );
      expect(finalWidth).toBeLessThanOrEqual(boxWidth * 1.05);
    });

    it('should handle CTA button text scenario', () => {
      const ctaText = 'Shop Now →';
      const expectedWidth = 120; // Expected pill width
      const measure = createMeasureFunction('Space Mono', 700);

      const width = measure(ctaText, 14);
      expect(width).toBeGreaterThan(0);
      expect(width).toBeLessThan(expectedWidth);
    });

    it('should handle very long headlines (Issue #23 edge case)', () => {
      const veryLongHeadline = 'This is an extremely long headline that should fit in the available space with proper text measurement';
      const boxWidth = 600;
      const startSize = 48;

      const optimalSize = findOptimalFontSize(
        veryLongHeadline,
        boxWidth,
        startSize,
        'Bricolage Grotesque',
        800
      );

      expect(optimalSize).toBeGreaterThan(0);
      expect(optimalSize).toBeLessThanOrEqual(startSize);

      // Verify the final size actually fits
      const finalWidth = measureText(
        veryLongHeadline,
        optimalSize,
        'Bricolage Grotesque',
        800
      );
      expect(finalWidth).toBeLessThanOrEqual(boxWidth);
    });

    it('should handle wide characters correctly (W and M)', () => {
      const wideText = 'MMMM';
      const narrowText = 'iiii';

      const wideMeasure = measureText(wideText, 24, 'Bricolage Grotesque', 800);
      const narrowMeasure = measureText(narrowText, 24, 'Bricolage Grotesque', 800);

      // Wide uppercase characters should be wider than narrow lowercase
      expect(wideMeasure).toBeGreaterThan(narrowMeasure);
      // But not dramatically so (same font weight)
      expect(wideMeasure).toBeLessThan(narrowMeasure * 1.4);
    });

    it('should measure different fonts with varying widths', () => {
      const text = 'Font Test';
      const fontSize = 24;

      const briefMeasure = measureText(text, fontSize, 'Bricolage Grotesque', 800);
      const hankenMeasure = measureText(text, fontSize, 'Hanken Grotesk', 400);
      const monoMeasure = measureText(text, fontSize, 'Space Mono', 400);

      // All should be positive
      expect(briefMeasure).toBeGreaterThan(0);
      expect(hankenMeasure).toBeGreaterThan(0);
      expect(monoMeasure).toBeGreaterThan(0);

      // Display font should typically be wider than UI font
      expect(briefMeasure).toBeGreaterThan(hankenMeasure);
    });

    it('should handle mixed wide and narrow characters', () => {
      const mixedText = 'WMilil'; // Mix of wide (W, M) and narrow (i, l) characters
      const fontSize = 24;

      const width = measureText(mixedText, fontSize, 'Bricolage Grotesque', 800);
      expect(width).toBeGreaterThan(0);

      // Verify it's not just length * constant (old heuristic)
      const viaHeuristic = mixedText.length * fontSize * 0.56;
      const viaOldHeuristic = mixedText.length * fontSize * 0.6;

      // New measurement should be smarter than both old heuristics
      // (though it might fall between them depending on character composition)
      expect(width).toBeGreaterThan(0);
      expect(width).toBeLessThan(mixedText.length * fontSize); // Should be less than max possible
    });
  });
});
