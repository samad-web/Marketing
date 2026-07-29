import { describe, it, expect, beforeEach } from 'vitest';
import { IndustryDetectionService } from '../../../src/services/ai/industry-detection.service';

describe('IndustryDetectionService', () => {
  let service: IndustryDetectionService;

  beforeEach(() => {
    service = new IndustryDetectionService();
  });

  describe('detectIndustry', () => {
    it('should return high confidence when industry is specified', () => {
      const result = service.detectIndustry({
        businessName: 'Test Business',
        industry: 'Technology',
      });

      expect(result.industry).toBe('Technology');
      expect(result.confidence).toBe(0.95);
    });

    it('should detect Technology industry', () => {
      const result = service.detectIndustry({
        businessName: 'Tech Solutions',
        description: 'Software development and cloud services',
      });

      expect(result.industry).toBe('Technology');
      expect(result.confidence).toBeGreaterThan(0.5);
    });

    it('should detect Healthcare industry', () => {
      const result = service.detectIndustry({
        businessName: 'Wellness Clinic',
        description: 'Medical services and therapy',
      });

      expect(result.industry).toBe('Healthcare');
      expect(result.confidence).toBeGreaterThan(0.5);
    });

    it('should detect Restaurant industry', () => {
      const result = service.detectIndustry({
        businessName: 'Gourmet Bistro',
        description: 'Fine dining restaurant with chef-prepared cuisine',
      });

      expect(result.industry).toBe('Restaurant');
      expect(result.confidence).toBeGreaterThan(0.5);
    });

    it('should default to General when no keywords match', () => {
      const result = service.detectIndustry({
        businessName: 'XYZ Business',
      });

      expect(result.industry).toBe('General');
      expect(result.confidence).toBe(0.5);
    });

    it('should be case insensitive', () => {
      const result1 = service.detectIndustry({
        businessName: 'Tech Company',
        description: 'SOFTWARE DEVELOPMENT',
      });

      const result2 = service.detectIndustry({
        businessName: 'Tech Company',
        description: 'software development',
      });

      expect(result1.industry).toBe(result2.industry);
      expect(result1.confidence).toBe(result2.confidence);
    });
  });

  describe('detectCampaignType', () => {
    it('should detect Promotional campaign', () => {
      const result = service.detectCampaignType({
        preferredTone: 'Energetic',
      }, 'Summer sale promotion');

      expect(result).toBe('Promotional');
    });

    it('should detect Brand Awareness campaign', () => {
      const result = service.detectCampaignType({
        personality: 'Professional',
      }, 'Build brand awareness');

      expect(result).toBe('Brand Awareness');
    });

    it('should return General for unknown campaign types', () => {
      const result = service.detectCampaignType({
        personality: 'Professional',
      });

      expect(result).toBe('General');
    });
  });

  describe('getIndustryPresets', () => {
    it('should return presets for Technology', () => {
      const presets = service.getIndustryPresets('Technology');

      expect(presets.styles).toContain('Modern');
      expect(presets.compositions.length).toBeGreaterThan(0);
      expect(presets.keywords.length).toBeGreaterThan(0);
    });

    it('should return presets for Retail', () => {
      const presets = service.getIndustryPresets('Retail');

      expect(presets.styles).toContain('Modern');
      expect(presets.compositions.length).toBeGreaterThan(0);
    });

    it('should return default presets for unknown industry', () => {
      const presets = service.getIndustryPresets('Unknown Industry');

      expect(presets.styles).toBeDefined();
      expect(presets.compositions).toBeDefined();
      expect(presets.styles.length).toBeGreaterThan(0);
      expect(presets.compositions.length).toBeGreaterThan(0);
    });

    it('should be case insensitive', () => {
      const presets1 = service.getIndustryPresets('technology');
      const presets2 = service.getIndustryPresets('TECHNOLOGY');

      expect(presets1.styles).toEqual(presets2.styles);
      expect(presets1.compositions).toEqual(presets2.compositions);
    });
  });
});
