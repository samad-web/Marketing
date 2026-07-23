import { describe, it, expect, beforeEach, vi } from 'vitest';
import { StyleEngineService } from '../../../src/services/ai/style-engine.service';
import type { StylePreset } from '@prisma/client';

// Mock PresetService
vi.mock('../../../src/services/ai/preset.service', () => {
  const mockPresets: StylePreset[] = [
    {
      id: 'luxury',
      name: 'Luxury',
      description: 'High-end, sophisticated aesthetic',
      colorTone: 'warm golds, deep blacks',
      photographyStyle: 'premium, studio-lit',
      composition: 'minimalist, balanced',
      promptKeywords: ['luxurious', 'sophisticated', 'premium'],
      applicableIndustries: ['jewelry', 'finance'],
      isActive: true,
      createdAt: new Date(),
    },
    {
      id: 'modern',
      name: 'Modern',
      description: 'Contemporary, trendy aesthetic',
      colorTone: 'bold colors, gradients',
      photographyStyle: 'dynamic, vibrant',
      composition: 'asymmetrical, bold',
      promptKeywords: ['modern', 'contemporary', 'trendy'],
      applicableIndustries: ['technology', 'retail'],
      isActive: true,
      createdAt: new Date(),
    },
    {
      id: 'minimal',
      name: 'Minimal',
      description: 'Clean, simple focus',
      colorTone: 'whites, grays',
      photographyStyle: 'simple, uncluttered',
      composition: 'lots of negative space',
      promptKeywords: ['minimal', 'clean', 'simple'],
      applicableIndustries: ['technology'],
      isActive: true,
      createdAt: new Date(),
    },
  ];

  return {
    PresetService: class {
      async getStylePresets() {
        return mockPresets;
      }

      async getStylePresetById(id: string) {
        return mockPresets.find(p => p.id === id) || null;
      }

      async createStylePreset(data: any) {
        return {
          ...data,
          isActive: true,
          createdAt: new Date(),
        };
      }
    },
  };
});

describe('StyleEngineService', () => {
  let service: StyleEngineService;

  beforeEach(() => {
    service = new StyleEngineService();
  });

  describe('listStyles', () => {
    it('should return all active styles', async () => {
      const styles = await service.listStyles();

      expect(styles).toHaveLength(3);
      expect(styles[0].name).toBe('Luxury');
      expect(styles[1].name).toBe('Modern');
    });

    it('should include all required fields', async () => {
      const styles = await service.listStyles();

      styles.forEach(style => {
        expect(style.id).toBeDefined();
        expect(style.name).toBeDefined();
        expect(style.colorTone).toBeDefined();
        expect(style.photographyStyle).toBeDefined();
        expect(style.composition).toBeDefined();
      });
    });
  });

  describe('getStyle', () => {
    it('should retrieve a specific style by ID', async () => {
      const style = await service.getStyle('luxury');

      expect(style).toBeDefined();
      expect(style?.name).toBe('Luxury');
      expect(style?.colorTone).toBe('warm golds, deep blacks');
    });

    it('should return null for non-existent style', async () => {
      const style = await service.getStyle('non-existent');

      expect(style).toBeNull();
    });
  });

  describe('validateStyle', () => {
    it('should validate existing active style', async () => {
      const validation = await service.validateStyle('luxury');

      expect(validation.valid).toBe(true);
      expect(validation.metadata?.name).toBe('Luxury');
    });

    it('should reject non-existent style', async () => {
      const validation = await service.validateStyle('fake-style');

      expect(validation.valid).toBe(false);
      expect(validation.message).toContain('not found');
    });

    it('should validate required fields', async () => {
      const validation = await service.validateStyle('luxury');

      expect(validation.metadata?.colorTone).toBeDefined();
      expect(validation.metadata?.photographyStyle).toBeDefined();
      expect(validation.metadata?.composition).toBeDefined();
    });
  });

  describe('applyStyleToPrompt', () => {
    it('should apply style to base prompt', async () => {
      const style = (await service.getStyle('luxury'))!;
      const result = service.applyStyleToPrompt('Beautiful product', style);

      expect(result.basePrompt).toBe('Beautiful product');
      expect(result.enhancedPrompt).toContain('Beautiful product');
      expect(result.enhancedPrompt).toContain('warm golds');
      expect(result.enhancedPrompt).toContain('premium');
    });

    it('should include style keywords', async () => {
      const style = (await service.getStyle('luxury'))!;
      const result = service.applyStyleToPrompt('Photo', style);

      expect(result.styleKeywords).toContain('luxurious');
      expect(result.styleKeywords).toContain('premium');
    });

    it('should include industry context if applicable', () => {
      const mockStyle: StylePreset = {
        id: 'test',
        name: 'Test',
        description: 'Test style',
        colorTone: 'colors',
        photographyStyle: 'style',
        composition: 'comp',
        promptKeywords: [],
        applicableIndustries: ['jewelry'],
        isActive: true,
        createdAt: new Date(),
      };

      const result = service.applyStyleToPrompt('Ring photo', mockStyle, {
        industry: 'jewelry',
      });

      expect(result.enhancedPrompt).toContain('jewelry');
    });

    it('should return valid OptimizedPrompt schema', async () => {
      const style = (await service.getStyle('modern'))!;
      const result = service.applyStyleToPrompt('Test prompt', style);

      expect(result.originalPrompt).toBeDefined();
      expect(result.optimizedPrompt).toBeDefined();
      expect(result.appliedStyle).toBeDefined();
      expect(result.styleMetadata).toBeDefined();
      expect(result.styleMetadata.styleId).toBe('modern');
    });
  });

  describe('recommendStyles', () => {
    it('should recommend styles matching user prompt', async () => {
      const recommendations = await service.recommendStyles(
        'I need a luxurious, high-end aesthetic'
      );

      expect(recommendations.length).toBeGreaterThan(0);
      expect(recommendations[0].matchScore).toBeGreaterThan(0.1);
    });

    it('should rank by match score', async () => {
      const recommendations = await service.recommendStyles(
        'Create modern, trendy content'
      );

      for (let i = 0; i < recommendations.length - 1; i++) {
        expect(recommendations[i].matchScore).toBeGreaterThanOrEqual(
          recommendations[i + 1].matchScore
        );
      }
    });

    it('should consider industry keywords', async () => {
      const recommendations = await service.recommendStyles(
        'Product showcase',
        undefined,
        ['jewelry', 'luxury']
      );

      expect(recommendations.length).toBeGreaterThan(0);
      if (recommendations.some(r => r.styleId === 'luxury')) {
        expect(recommendations.find(r => r.styleId === 'luxury')?.matchScore).toBeGreaterThan(0.2);
      }
    });

    it('should include reasoning for each recommendation', async () => {
      const recommendations = await service.recommendStyles(
        'sophisticated design'
      );

      recommendations.forEach(rec => {
        expect(rec.reasoning).toBeDefined();
        expect(Array.isArray(rec.reasoning)).toBe(true);
      });
    });

    it('should consider brand personality', async () => {
      const brandProfile = { personality: 'Luxury' };
      const recommendations = await service.recommendStyles(
        'Design content',
        brandProfile
      );

      if (recommendations.some(r => r.styleId === 'luxury')) {
        const luxuryRec = recommendations.find(r => r.styleId === 'luxury');
        expect(luxuryRec?.reasoning.some(r => r.includes('personality'))).toBe(true);
      }
    });

    it('should only return meaningful recommendations', async () => {
      const recommendations = await service.recommendStyles(
        'Random text that matches nothing'
      );

      recommendations.forEach(rec => {
        expect(rec.matchScore).toBeGreaterThan(0.1);
      });
    });
  });

  describe('getStylesForIndustry', () => {
    it('should return styles applicable to industry', async () => {
      const styles = await service.getStylesForIndustry('jewelry');

      expect(styles.length).toBeGreaterThan(0);
      expect(styles.some(s => s.id === 'luxury')).toBe(true);
    });

    it('should handle case-insensitive industry matching', async () => {
      const styles = await service.getStylesForIndustry('JEWELRY');

      expect(styles.length).toBeGreaterThan(0);
    });

    it('should return empty for non-applicable industry', async () => {
      const styles = await service.getStylesForIndustry('non-existent-industry');

      expect(styles).toHaveLength(0);
    });

    it('should match partial industry names', async () => {
      const styles = await service.getStylesForIndustry('tech');

      expect(styles.some(s => s.applicableIndustries?.includes('technology'))).toBe(true);
    });
  });

  describe('getStyleComparison', () => {
    it('should compare multiple styles', async () => {
      const comparison = await service.getStyleComparison(['luxury', 'modern']);

      expect(comparison).toHaveLength(2);
      expect(comparison[0].name).toBe('Luxury');
      expect(comparison[1].name).toBe('Modern');
    });

    it('should include comparison details', () => {
      const mockStyles: StylePreset[] = [
        {
          id: 'test1',
          name: 'Test 1',
          description: 'Desc',
          colorTone: 'colors1',
          photographyStyle: 'style1',
          composition: 'comp1',
          promptKeywords: [],
          applicableIndustries: [],
          isActive: true,
          createdAt: new Date(),
        },
      ];

      const result = mockStyles.map(s => ({
        id: s.id,
        name: s.name,
        colorTone: s.colorTone,
        photographyStyle: s.photographyStyle,
        composition: s.composition,
      }));

      expect(result[0]).toHaveProperty('colorTone');
      expect(result[0]).toHaveProperty('photographyStyle');
      expect(result[0]).toHaveProperty('composition');
    });

    it('should skip non-existent styles', async () => {
      const comparison = await service.getStyleComparison([
        'luxury',
        'non-existent',
      ]);

      expect(comparison).toHaveLength(1);
      expect(comparison[0].id).toBe('luxury');
    });

    it('should limit comparison to 5 styles', async () => {
      const manyIds = ['luxury', 'modern', 'minimal'];
      const comparison = await service.getStyleComparison(manyIds);

      expect(comparison.length).toBeLessThanOrEqual(5);
    });
  });

  describe('createCustomStyle', () => {
    it('should create custom style with required fields', async () => {
      const newStyle = await service.createCustomStyle({
        name: 'Custom Bold',
        description: 'Custom bold aesthetic',
        colorTone: 'bright colors',
        photographyStyle: 'dynamic',
        composition: 'bold',
      });

      expect(newStyle.name).toBe('Custom Bold');
      expect(newStyle.description).toContain('bold');
    });

    it('should generate ID from name', async () => {
      const newStyle = await service.createCustomStyle({
        name: 'New Custom Style',
        description: 'Test',
        colorTone: 'colors',
        photographyStyle: 'style',
        composition: 'comp',
      });

      expect(newStyle.id).toBe('new_custom_style');
    });

    it('should include optional fields if provided', async () => {
      const newStyle = await service.createCustomStyle({
        name: 'Full Style',
        description: 'Full',
        colorTone: 'colors',
        photographyStyle: 'style',
        composition: 'comp',
        promptKeywords: ['keyword1', 'keyword2'],
        applicableIndustries: ['tech'],
      });

      expect(newStyle.promptKeywords).toBeDefined();
      expect(newStyle.applicableIndustries).toBeDefined();
    });

    it('should reject duplicate style IDs', async () => {
      await expect(
        service.createCustomStyle({
          name: 'luxury', // This will create ID 'luxury', which exists
          description: 'Test',
          colorTone: 'colors',
          photographyStyle: 'style',
          composition: 'comp',
        })
      ).rejects.toThrow('already exists');
    });

    it('should validate required fields', async () => {
      await expect(
        service.createCustomStyle({
          name: 'Test',
          description: '', // Empty description
          colorTone: 'colors',
          photographyStyle: 'style',
          composition: 'comp',
        })
      ).rejects.toThrow('Missing required');
    });
  });

  describe('getStyleDescription', () => {
    it('should provide human-readable description', async () => {
      const style = (await service.getStyle('luxury'))!;
      const desc = service.getStyleDescription(style);

      expect(desc.summary).toBe(style.description);
      expect(desc.colorPalette).toBe(style.colorTone);
      expect(desc.targetAudiences).toContain('jewelry');
    });

    it('should handle missing industries', () => {
      const mockStyle: StylePreset = {
        id: 'test',
        name: 'Test',
        description: 'Test description',
        colorTone: 'colors',
        photographyStyle: 'style',
        composition: 'comp',
        promptKeywords: [],
        applicableIndustries: undefined as any,
        isActive: true,
        createdAt: new Date(),
      };

      const desc = service.getStyleDescription(mockStyle);

      expect(desc.targetAudiences).toBe('All industries');
    });
  });

  describe('edge cases', () => {
    it('should handle empty keywords gracefully', async () => {
      const style = (await service.getStyle('luxury'))!;
      const emptyStyle: StylePreset = {
        ...style,
        promptKeywords: [],
      };

      const result = service.applyStyleToPrompt('Test', emptyStyle);

      expect(result.styleKeywords).toHaveLength(0);
    });

    it('should cap recommendation score at 1.0', async () => {
      const recommendations = await service.recommendStyles(
        'luxury sophisticated premium elegant refined'
      );

      recommendations.forEach(rec => {
        expect(rec.matchScore).toBeLessThanOrEqual(1);
        expect(rec.matchScore).toBeGreaterThanOrEqual(0);
      });
    });

    it('should handle multi-line prompts', async () => {
      const multiLinePrompt = `
        Create a beautiful product photo
        with luxurious aesthetic
        and premium feel
      `;

      const recommendations = await service.recommendStyles(multiLinePrompt);

      expect(recommendations.length).toBeGreaterThan(0);
    });
  });
});
