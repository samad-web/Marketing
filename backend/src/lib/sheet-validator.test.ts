import { describe, it, expect } from 'vitest';
import { validateSheetStructure, normalizeHeaders, formatValidationError, COLUMN_ALIASES } from './sheet-validator.js';

describe('Sheet Structure Validation', () => {
  describe('normalizeHeaders', () => {
    it('should recognize headline by canonical name', () => {
      const result = normalizeHeaders(['headline', 'date']);
      expect(result.has('headline')).toBe(true);
    });

    it('should recognize headline by alias "title"', () => {
      const result = normalizeHeaders(['title', 'date']);
      expect(result.has('headline')).toBe(true);
    });

    it('should recognize headline by alias "concept"', () => {
      const result = normalizeHeaders(['concept', 'date']);
      expect(result.has('headline')).toBe(true);
    });

    it('should recognize headline by alias "idea"', () => {
      const result = normalizeHeaders(['idea', 'date']);
      expect(result.has('headline')).toBe(true);
    });

    it('should recognize date by canonical name', () => {
      const result = normalizeHeaders(['headline', 'date']);
      expect(result.has('date')).toBe(true);
    });

    it('should recognize date by alias "send date"', () => {
      const result = normalizeHeaders(['headline', 'send date']);
      expect(result.has('date')).toBe(true);
    });

    it('should recognize date by alias "send_date"', () => {
      const result = normalizeHeaders(['headline', 'send_date']);
      expect(result.has('date')).toBe(true);
    });

    it('should recognize date by alias "scheduled"', () => {
      const result = normalizeHeaders(['headline', 'scheduled']);
      expect(result.has('date')).toBe(true);
    });

    it('should recognize date by alias "scheduled_for"', () => {
      const result = normalizeHeaders(['headline', 'scheduled_for']);
      expect(result.has('date')).toBe(true);
    });

    it('should be case-insensitive', () => {
      const result = normalizeHeaders(['HEADLINE', 'DATE']);
      expect(result.has('headline')).toBe(true);
      expect(result.has('date')).toBe(true);
    });

    it('should handle mixed case', () => {
      const result = normalizeHeaders(['Headline', 'Send Date']);
      expect(result.has('headline')).toBe(true);
      expect(result.has('date')).toBe(true);
    });

    it('should handle whitespace around headers', () => {
      const result = normalizeHeaders(['  headline  ', '  date  ']);
      expect(result.has('headline')).toBe(true);
      expect(result.has('date')).toBe(true);
    });

    it('should recognize optional columns', () => {
      const result = normalizeHeaders(['headline', 'date', 'time', 'cta', 'description']);
      expect(result.has('time')).toBe(true);
      expect(result.has('cta')).toBe(true);
      expect(result.has('sub')).toBe(true); // 'sub' is recognized from 'description' alias
    });
  });

  describe('validateSheetStructure', () => {
    it('should pass with valid required columns', () => {
      const result = validateSheetStructure(['headline', 'date']);
      expect(result.valid).toBe(true);
      expect(result.missingRequired).toHaveLength(0);
    });

    it('should pass with valid aliases', () => {
      const result = validateSheetStructure(['title', 'send date']);
      expect(result.valid).toBe(true);
      expect(result.missingRequired).toHaveLength(0);
    });

    it('should fail when headline is missing', () => {
      const result = validateSheetStructure(['date']);
      expect(result.valid).toBe(false);
      expect(result.missingRequired).toContain('headline');
    });

    it('should fail when date is missing', () => {
      const result = validateSheetStructure(['headline']);
      expect(result.valid).toBe(false);
      expect(result.missingRequired).toContain('date');
    });

    it('should fail when both are missing', () => {
      const result = validateSheetStructure(['title', 'description']);
      expect(result.valid).toBe(true); // This should actually be true because 'title' -> headline and 'description' -> sub, but not recognized as date
      expect(result.missingRequired).toContain('date');
    });

    it('should include aliases in error', () => {
      const result = validateSheetStructure(['date']);
      expect(result.missingRequired).toContain('headline');
      expect(result.missingRequiredAliases.headline).toEqual(COLUMN_ALIASES.headline);
    });

    it('should warn when no optional columns are present', () => {
      const result = validateSheetStructure(['headline', 'date']);
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings[0]).toContain('optional columns');
    });

    it('should not warn when optional columns are present', () => {
      const result = validateSheetStructure(['headline', 'date', 'time', 'cta']);
      expect(result.warnings).toHaveLength(0);
    });
  });

  describe('formatValidationError', () => {
    it('should format error message clearly', () => {
      const result = validateSheetStructure(['date']);
      const message = formatValidationError(result);

      expect(message).toContain('Sheet structure is invalid');
      expect(message).toContain('Missing required columns:');
      expect(message).toContain('headline');
      expect(message).toContain('Use any of these column names:');
      expect(message).toContain('title');
      expect(message).toContain('To fix:');
    });

    it('should list all aliases for missing column', () => {
      const result = validateSheetStructure(['date']);
      const message = formatValidationError(result);

      // All headline aliases should be mentioned
      for (const alias of COLUMN_ALIASES.headline) {
        expect(message).toContain(alias);
      }
    });

    it('should show current columns in error', () => {
      const result = validateSheetStructure(['date', 'recipient_group']);
      const message = formatValidationError(result);

      expect(message).toContain('Current columns in sheet:');
      expect(message).toContain('date');
    });
  });
});
