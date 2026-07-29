import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BrandProfileGeneratorService } from '../../../src/services/ai/brand-profile-generator.service';

vi.mock('axios');
vi.mock('../../../src/config/env');

describe('BrandProfileGeneratorService', () => {
  let service: BrandProfileGeneratorService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new BrandProfileGeneratorService();
  });

  describe('parseAIResponse', () => {
    it('should parse valid AI response', () => {
      const response = JSON.stringify({
        businessName: 'Test Business',
        industry: 'Technology',
        personality: 'Professional',
        preferredTone: 'Formal',
      });

      const result = (service as any).parseAIResponse(response, 'Test Business');

      expect(result.businessName).toBe('Test Business');
      expect(result.industry).toBe('Technology');
    });

    it('should throw error on invalid JSON', () => {
      expect(() => {
        (service as any).parseAIResponse('invalid json', 'Test Business');
      }).toThrow();
    });
  });

  describe('validateGeneratedProfile', () => {
    it('should validate correct profile', async () => {
      const profile = {
        businessName: 'Test Business',
        industry: 'Technology',
      };

      const result = await service.validateGeneratedProfile(profile as any);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject profile without business name', async () => {
      const profile = {
        businessName: '',
        industry: 'Technology',
      };

      const result = await service.validateGeneratedProfile(profile as any);

      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should reject profile without industry', async () => {
      const profile = {
        businessName: 'Test Business',
        industry: '',
      };

      const result = await service.validateGeneratedProfile(profile as any);

      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });
  });

  describe('buildPrompt', () => {
    it('should build prompt with business name and description', () => {
      const prompt = (service as any).buildPrompt({
        businessName: 'TechFlow Solutions',
        description: 'A software development company',
      });

      expect(prompt).toContain('TechFlow Solutions');
      expect(prompt).toContain('A software development company');
      expect(prompt.toLowerCase()).toContain('json'); // prompt says "JSON"
    });

    it('should build prompt with only business name', () => {
      const prompt = (service as any).buildPrompt({
        businessName: 'TechFlow Solutions',
      });

      expect(prompt).toContain('TechFlow Solutions');
      expect(prompt.toLowerCase()).toContain('json'); // prompt says "JSON"
    });
  });
});
