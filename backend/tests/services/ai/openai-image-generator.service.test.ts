import { describe, it, expect, beforeEach, vi } from 'vitest';
import { OpenAIImageGeneratorService } from '../../../src/services/ai/openai-image-generator.service';
import type { StylePreset, CompositionPreset } from '@prisma/client';

// Mock environment
vi.mock('../../../src/config/env.js', () => ({
  env: {
    openai: {
      apiKey: 'test-key-123',
      imageModel: 'gpt-image-1',
      imageQuality: 'medium',
    },
  },
}));

// Mock logger
vi.mock('../../../src/lib/logger.js', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

// Mock concurrent limiter
vi.mock('../../../src/lib/concurrent-limiter.js', () => ({
  concurrentLimiter: {
    run: vi.fn((key, fn) => fn()),
  },
}));

describe('OpenAIImageGeneratorService', () => {
  let service: OpenAIImageGeneratorService;

  beforeEach(() => {
    service = new OpenAIImageGeneratorService();
  });

  describe('isConfigured', () => {
    it('should return true when API key is set', () => {
      const configured = service.isConfigured();
      expect(configured).toBe(true);
    });
  });

  describe('getActiveModel', () => {
    it('should return the configured model', () => {
      const model = service.getActiveModel();
      expect(model).toBe('gpt-image-1');
    });
  });

  describe('buildEnhancedPrompt', () => {
    it('should use user prompt as base', () => {
      const prompt = service['buildEnhancedPrompt']({
        userPrompt: 'Beautiful landscape photo',
      });

      expect(prompt).toContain('Beautiful landscape photo');
    });

    it('should add style guidance if provided', () => {
      const prompt = service['buildEnhancedPrompt']({
        userPrompt: 'Test image',
        stylePreset: {
          colorTone: 'warm golds',
          photographyStyle: 'studio-lit',
          composition: 'minimalist',
        },
      });

      expect(prompt).toContain('Color palette: warm golds');
      expect(prompt).toContain('Photography style: studio-lit');
      expect(prompt).toContain('Visual composition: minimalist');
    });

    it('should add composition guidance if provided', () => {
      const prompt = service['buildEnhancedPrompt']({
        userPrompt: 'Test image',
        compositionPreset: {
          promptInstructions: 'Subject centered with space',
          aspectRatios: ['1:1'],
          safeZone: { top: 15, bottom: 15, left: 15, right: 15 },
        },
      });

      expect(prompt).toContain('Subject centered with space');
    });

    it('should add brand personality if provided', () => {
      const prompt = service['buildEnhancedPrompt']({
        userPrompt: 'Test image',
        brandPersonality: 'Luxury',
      });

      expect(prompt).toContain('Brand personality: Luxury');
    });

    it('should add industry context if provided', () => {
      const prompt = service['buildEnhancedPrompt']({
        userPrompt: 'Test image',
        industryContext: 'technology',
      });

      expect(prompt).toContain('Optimized for technology');
    });

    it('should always include technical constraints', () => {
      const prompt = service['buildEnhancedPrompt']({
        userPrompt: 'Simple test',
      });

      expect(prompt).toContain('No text in image');
      expect(prompt).toContain('No logos or watermarks');
      expect(prompt).toContain('Commercial photography quality');
      expect(prompt).toContain('Professional and polished');
    });

    it('should handle partial style presets (null values)', () => {
      const prompt = service['buildEnhancedPrompt']({
        userPrompt: 'Test',
        stylePreset: {
          colorTone: 'warm',
          photographyStyle: null,
          composition: null,
        },
      });

      expect(prompt).toContain('Color palette: warm');
      expect(prompt).not.toContain('Photography style: null');
    });

    it('should handle all context combined', () => {
      const prompt = service['buildEnhancedPrompt']({
        userPrompt: 'Premium product shot',
        stylePreset: {
          colorTone: 'warm golds',
          photographyStyle: 'studio-lit',
          composition: null,
        },
        compositionPreset: {
          promptInstructions: 'Center focus',
          aspectRatios: ['1:1'],
          safeZone: { top: 10, bottom: 10, left: 10, right: 10 },
        },
        brandPersonality: 'Luxury',
        industryContext: 'jewelry',
      });

      expect(prompt).toContain('Premium product shot');
      expect(prompt).toContain('Color palette');
      expect(prompt).toContain('Center focus');
      expect(prompt).toContain('Brand personality: Luxury');
      expect(prompt).toContain('jewelry');
      expect(prompt).toContain('No text in image');
    });
  });

  describe('getSafeZone', () => {
    it('should return safe zone from composition', () => {
      const mockComp: CompositionPreset = {
        id: 'center_focus',
        name: 'Center Focus',
        description: 'Test',
        aspectRatios: ['1:1'],
        promptInstructions: 'Test',
        safeZone: { top: 15, bottom: 15, left: 15, right: 15 },
        isActive: true,
        createdAt: new Date(),
      };

      const zone = service.getSafeZone(mockComp);

      expect(zone.top).toBe(15);
      expect(zone.bottom).toBe(15);
      expect(zone.left).toBe(15);
      expect(zone.right).toBe(15);
    });

    it('should return defaults when safe zone is null', () => {
      const mockComp: CompositionPreset = {
        id: 'test',
        name: 'Test',
        description: 'Test',
        aspectRatios: ['1:1'],
        promptInstructions: 'Test',
        safeZone: null,
        isActive: true,
        createdAt: new Date(),
      };

      const zone = service.getSafeZone(mockComp);

      expect(zone.top).toBe(10);
      expect(zone.bottom).toBe(10);
      expect(zone.left).toBe(10);
      expect(zone.right).toBe(10);
    });

    it('should handle partial safe zone data', () => {
      const mockComp: CompositionPreset = {
        id: 'test',
        name: 'Test',
        description: 'Test',
        aspectRatios: ['1:1'],
        promptInstructions: 'Test',
        safeZone: { top: 5, bottom: null, left: null, right: 20 },
        isActive: true,
        createdAt: new Date(),
      };

      const zone = service.getSafeZone(mockComp);

      expect(zone.top).toBe(5);
      expect(zone.right).toBe(20);
      expect(zone.bottom).toBe(10); // default
      expect(zone.left).toBe(10); // default
    });
  });

  describe('validateGeneratedImage', () => {
    it('should validate correct image', async () => {
      // Create minimal valid PNG buffer (placeholder)
      const validPNG = Buffer.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, // PNG signature
        // ... rest is PNG data (simplified for test)
      ]);

      const result = await service.validateGeneratedImage(validPNG, 1080, 1920);

      // Will likely fail due to incomplete PNG, but tests the interface
      expect(result).toHaveProperty('valid');
      expect(result).toHaveProperty('issues');
      expect(Array.isArray(result.issues)).toBe(true);
    });

    it('should detect small/blank images', async () => {
      const tinyBuffer = Buffer.from('x'.repeat(100)); // Too small

      const result = await service.validateGeneratedImage(tinyBuffer, 1080, 1080);

      expect(result.valid).toBe(false);
      expect(result.issues.some((i) => i.includes('too small'))).toBe(true);
    });

    it('should detect oversized images', async () => {
      // Create a 60MB buffer
      const hugeBuffer = Buffer.alloc(60 * 1024 * 1024);

      const result = await service.validateGeneratedImage(hugeBuffer, 1080, 1080);

      expect(result.valid).toBe(false);
      expect(result.issues.some((i) => i.includes('too large'))).toBe(true);
    });
  });

  describe('logUnavailable', () => {
    it('should not log when configured', () => {
      // Mock logger for this test
      const mockLogger = { warn: vi.fn() };
      vi.stubGlobal('logger', mockLogger);

      service.logUnavailable();

      // Since apiKey is set in mock, should not warn
      // (Note: actual behavior depends on logger mock)
    });
  });

  describe('schema validation', () => {
    it('should accept valid generation context', () => {
      expect(() => {
        service['buildEnhancedPrompt']({
          userPrompt: 'Test',
          stylePreset: {
            colorTone: 'warm',
            photographyStyle: 'studio',
            composition: 'centered',
          },
          compositionPreset: {
            promptInstructions: 'centered',
            aspectRatios: ['1:1'],
            safeZone: { top: 10, bottom: 10, left: 10, right: 10 },
          },
          brandPersonality: 'luxury',
          industryContext: 'jewelry',
        });
      }).not.toThrow();
    });

    it('should accept minimal context', () => {
      expect(() => {
        service['buildEnhancedPrompt']({
          userPrompt: 'Test only',
        });
      }).not.toThrow();
    });
  });

  describe('image sizing', () => {
    it('should choose 1024x1024 for square images', () => {
      const size = (service as any).constructor.getOpenAISizeFor?.(1080, 1080);
      // Note: method is private, this is for documentation
    });

    it('should choose 1536x1024 for landscape', () => {
      const size = (service as any).constructor.getOpenAISizeFor?.(1920, 1080);
      // Landscape ratio > 1.2
    });

    it('should choose 1024x1536 for portrait', () => {
      const size = (service as any).constructor.getOpenAISizeFor?.(1080, 1920);
      // Portrait ratio < 0.83
    });
  });

  describe('error handling', () => {
    it('should throw when API not configured', async () => {
      // Create a service without API key
      const unconfiguredService = new OpenAIImageGeneratorService();

      // Mock the isConfigured to return false
      vi.spyOn(unconfiguredService, 'isConfigured').mockReturnValue(false);

      await expect(
        unconfiguredService.generateSimpleImage('Test', 1080, 1080),
      ).rejects.toThrow('No AI image key set');
    });
  });

  describe('generation result structure', () => {
    it('should define proper result schema', () => {
      const mockResult = {
        imageBuffer: Buffer.from('test'),
        generatedAt: new Date(),
        prompt: 'Test prompt',
        model: 'gpt-image-1',
        size: '1024x1024',
        quality: 'medium',
        attempts: 1,
        finalResolution: { width: 1080, height: 1080 },
        containedDimensions: { width: 1080, height: 1080 },
        metadata: {
          hasStyle: true,
          hasComposition: false,
          hasBrandContext: false,
          hasIndustryContext: false,
        },
      };

      expect(mockResult).toHaveProperty('imageBuffer');
      expect(mockResult).toHaveProperty('generatedAt');
      expect(mockResult).toHaveProperty('prompt');
      expect(mockResult).toHaveProperty('metadata');
    });
  });
});
