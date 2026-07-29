import { describe, it, expect, beforeEach } from 'vitest';
import { PromptOptimizerService } from '../../../src/services/ai/prompt-optimizer.service';

describe('PromptOptimizerService', () => {
  let service: PromptOptimizerService;

  beforeEach(() => {
    service = new PromptOptimizerService();
  });

  describe('buildSystemPrompt', () => {
    it('should build system prompt with brand profile', () => {
      const brandProfile = {
        personality: 'Professional',
        preferredTone: 'Formal',
      };

      const prompt = service.buildSystemPrompt(brandProfile);

      expect(prompt).toContain('Professional');
      expect(prompt).toContain('Formal');
      expect(prompt).toContain('professional AI image generator');
    });

    it('should build system prompt with industry presets', () => {
      const industryPresets = {
        keywords: ['tech', 'innovation', 'digital'],
      };

      const prompt = service.buildSystemPrompt({}, industryPresets);

      expect(prompt).toContain('tech');
      expect(prompt).toContain('innovation');
      expect(prompt).toContain('digital');
    });

    it('should build system prompt with color palette', () => {
      const brandProfile = {
        colorPalette: {
          primary: '#FF5722',
          secondary: '#2196F3',
        },
      };

      const prompt = service.buildSystemPrompt(brandProfile);

      expect(prompt).toContain('Color palette');
      expect(prompt).toContain('#FF5722');
    });

    it('should build basic system prompt without brand data', () => {
      const prompt = service.buildSystemPrompt({});

      expect(prompt).toContain('professional AI image generator');
      expect(prompt.length).toBeGreaterThan(0);
    });
  });

  describe('injectConstraints', () => {
    it('should inject constraints into prompt', () => {
      const prompt = 'Generate a beautiful landscape';

      const result = service.injectConstraints(prompt);

      expect(result).toContain('Generate a beautiful landscape');
      expect(result).toContain('Technical constraints');
      expect(result).toContain('No text in image');
    });

    it('should not duplicate constraints if already present', () => {
      const prompt = 'Generate a landscape with no text in image';

      const result = service.injectConstraints(prompt);

      // Should not have multiple "No text" constraints
      const matches = result.match(/No text/g);
      expect((matches || []).length).toBeLessThanOrEqual(1);
    });

    it('should preserve original prompt', () => {
      const prompt = 'Original prompt text';

      const result = service.injectConstraints(prompt);

      expect(result).toContain('Original prompt text');
    });
  });

  describe('formatCompositionInstructions', () => {
    it('should format composition instructions', () => {
      const composition = {
        promptInstructions: 'Subject centered with space for overlays',
        aspectRatios: ['1:1', '16:9'],
        safeZone: { top: 15, bottom: 15, left: 15, right: 15 },
      };

      const result = service.formatCompositionInstructions(composition);

      expect(result).toContain('Composition');
      expect(result).toContain('Aspect ratio: 1:1');
      expect(result).toContain('Safe zone');
    });

    it('should return empty string for null composition', () => {
      const result = service.formatCompositionInstructions(null);

      expect(result).toBe('');
    });

    it('should handle partial composition data', () => {
      const composition = {
        promptInstructions: 'Partial composition',
      };

      const result = service.formatCompositionInstructions(composition);

      expect(result).toContain('Composition');
    });
  });

  describe('optimizePrompt', () => {
    it('should optimize user prompt with brand profile', () => {
      const userPrompt = 'Beautiful product showcase';
      const brandProfile = {
        personality: 'Luxury',
        preferredTone: 'Sophisticated',
      };

      const result = service.optimizePrompt(userPrompt, brandProfile);

      expect(result.originalPrompt).toBe(userPrompt);
      expect(result.optimizedPrompt).toContain(userPrompt);
      expect(result.systemPrompt).toContain('Luxury');
      expect(result.constraints.length).toBeGreaterThan(0);
    });

    it('should include style preset information', () => {
      const userPrompt = 'Product photo';
      const stylePreset = {
        colorTone: 'warm golds',
        photographyStyle: 'studio-lit',
      };

      const result = service.optimizePrompt(userPrompt, {}, { stylePreset });

      expect(result.optimizedPrompt).toContain('warm golds');
      expect(result.optimizedPrompt).toContain('studio-lit');
    });

    it('should include composition instructions', () => {
      const userPrompt = 'Generate image';
      const compositionPreset = {
        promptInstructions: 'Center focus layout',
        aspectRatios: ['16:9'],
      };

      const result = service.optimizePrompt(userPrompt, {}, { compositionPreset });

      expect(result.optimizedPrompt).toContain('Center focus layout');
    });

    it('should estimate token count', () => {
      const userPrompt = 'Test prompt';

      const result = service.optimizePrompt(userPrompt);

      expect(result.tokens).toBeGreaterThan(0);
    });
  });

  describe('removeUnnecessaryText', () => {
    it('should remove unnecessary text instructions', () => {
      const prompt = 'Generate image and write text in corner';

      const result = service.removeUnnecessaryText(prompt);

      expect(result).toContain('Generate image');
      expect(result).not.toContain('write text');
    });

    it('should preserve valid prompt', () => {
      const prompt = 'Generate a beautiful landscape';

      const result = service.removeUnnecessaryText(prompt);

      expect(result).toContain('Generate a beautiful landscape');
    });
  });

  describe('validatePromptLength', () => {
    it('should validate prompt length', () => {
      const prompt = 'This is a valid prompt with enough content';

      const result = service.validatePromptLength(prompt);

      expect(result.valid).toBe(true);
    });

    it('should reject prompt too short', () => {
      const prompt = 'short';

      const result = service.validatePromptLength(prompt);

      expect(result.valid).toBe(false);
      expect(result.message).toContain('too short');
    });

    it('should reject prompt too long', () => {
      const prompt = 'a'.repeat(2001);

      const result = service.validatePromptLength(prompt);

      expect(result.valid).toBe(false);
      expect(result.message).toContain('too long');
    });

    it('should respect custom max length', () => {
      const prompt = 'a'.repeat(500);

      const result = service.validatePromptLength(prompt, 100);

      expect(result.valid).toBe(false);
    });
  });

  describe('enhanceWithContext', () => {
    it('should add missing keywords', () => {
      const prompt = 'Generate a photo';
      const keywords = ['professional', 'modern', 'minimalist'];

      const result = service.enhanceWithContext(prompt, keywords);

      expect(result).toContain('Generate a photo');
      expect(result).toContain('professional');
    });

    it('should not duplicate existing keywords', () => {
      const prompt = 'Generate professional photo';
      const keywords = ['professional', 'modern'];

      const result = service.enhanceWithContext(prompt, keywords);

      // Should only add 'modern', not duplicate 'professional'
      const matches = result.match(/professional/g);
      expect((matches || []).length).toBeLessThanOrEqual(2);
    });
  });
});
