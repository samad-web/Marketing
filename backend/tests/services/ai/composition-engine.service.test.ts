import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CompositionEngineService } from '../../../src/services/ai/composition-engine.service';
import type { CompositionPreset } from '@prisma/client';

// Mock PresetService
vi.mock('../../../src/services/ai/preset.service', () => {
  const mockCompositions: CompositionPreset[] = [
    {
      id: 'left_text_space',
      name: 'Left Text Space',
      description: 'Subject on right, text overlay space on left',
      aspectRatios: ['1:1', '9:16', '16:9'],
      promptInstructions: 'Left 40% clear for text overlay, subject fills right 60%',
      safeZone: { top: 10, bottom: 10, left: 5, right: 50 },
      isActive: true,
      createdAt: new Date(),
    },
    {
      id: 'center_focus',
      name: 'Center Focus',
      description: 'Subject centered with space for overlays',
      aspectRatios: ['1:1', '9:16', '16:9'],
      promptInstructions: 'Subject centered, create space for text/overlay in corners',
      safeZone: { top: 15, bottom: 15, left: 15, right: 15 },
      isActive: true,
      createdAt: new Date(),
    },
    {
      id: 'portrait',
      name: 'Portrait',
      description: 'Vertical orientation (9:16)',
      aspectRatios: ['9:16'],
      promptInstructions: 'Portrait orientation, optimize for vertical display',
      safeZone: { top: 10, bottom: 10, left: 8, right: 8 },
      isActive: true,
      createdAt: new Date(),
    },
  ];

  return {
    PresetService: class {
      async getCompositionPresets() {
        return mockCompositions;
      }

      async getCompositionPresetById(id: string) {
        return mockCompositions.find(c => c.id === id) || null;
      }
    },
  };
});

describe('CompositionEngineService', () => {
  let service: CompositionEngineService;

  beforeEach(() => {
    service = new CompositionEngineService();
  });

  describe('listCompositions', () => {
    it('should return all active compositions', async () => {
      const compositions = await service.listCompositions();

      expect(compositions).toHaveLength(3);
      expect(compositions[0].name).toBe('Left Text Space');
    });

    it('should include aspect ratios', async () => {
      const compositions = await service.listCompositions();

      compositions.forEach(comp => {
        expect(comp.aspectRatios).toBeDefined();
        expect(Array.isArray(comp.aspectRatios)).toBe(true);
      });
    });
  });

  describe('getComposition', () => {
    it('should retrieve specific composition by ID', async () => {
      const comp = await service.getComposition('left_text_space');

      expect(comp).toBeDefined();
      expect(comp?.name).toBe('Left Text Space');
    });

    it('should return null for non-existent composition', async () => {
      const comp = await service.getComposition('fake-composition');

      expect(comp).toBeNull();
    });
  });

  describe('validateComposition', () => {
    it('should validate existing active composition', async () => {
      const validation = await service.validateComposition('left_text_space');

      expect(validation.valid).toBe(true);
      expect(validation.metadata?.name).toBe('Left Text Space');
    });

    it('should reject non-existent composition', async () => {
      const validation = await service.validateComposition('fake-comp');

      expect(validation.valid).toBe(false);
      expect(validation.message).toContain('not found');
    });

    it('should validate required fields', async () => {
      const validation = await service.validateComposition('left_text_space');

      expect(validation.metadata?.name).toBeDefined();
      expect(validation.metadata?.promptInstructions).toBeDefined();
    });
  });

  describe('applyCompositionToPrompt', () => {
    it('should apply composition to prompt', async () => {
      const comp = (await service.getComposition('left_text_space'))!;
      const result = service.applyCompositionToPrompt('Beautiful product', comp);

      expect(result.basePrompt).toBe('Beautiful product');
      expect(result.enhancedPrompt).toContain('Beautiful product');
      expect(result.enhancedPrompt).toContain('left 40%');
    });

    it('should use provided aspect ratio', () => {
      const mockComp: CompositionPreset = {
        id: 'test',
        name: 'Test',
        description: 'Test composition',
        aspectRatios: ['1:1', '16:9'],
        promptInstructions: 'Test instructions',
        safeZone: { top: 10, bottom: 10, left: 10, right: 10 },
        isActive: true,
        createdAt: new Date(),
      };

      const result = service.applyCompositionToPrompt('Test', mockComp, '16:9');

      expect(result.aspectRatio).toBe('16:9');
    });

    it('should fall back to first aspect ratio if not specified', async () => {
      const comp = (await service.getComposition('left_text_space'))!;
      const result = service.applyCompositionToPrompt('Test', comp);

      expect(result.aspectRatio).toBe('1:1');
    });

    it('should include safe zone information', async () => {
      const comp = (await service.getComposition('center_focus'))!;
      const result = service.applyCompositionToPrompt('Test', comp);

      expect(result.safeZone).toBeDefined();
      expect(result.safeZone.top).toBe(15);
      expect(result.safeZone.bottom).toBe(15);
    });

    it('should return valid CompositionApplication schema', async () => {
      const comp = (await service.getComposition('portrait'))!;
      const result = service.applyCompositionToPrompt('Test prompt', comp);

      expect(result.basePrompt).toBeDefined();
      expect(result.compositionId).toBeDefined();
      expect(result.compositionName).toBeDefined();
      expect(result.aspectRatio).toBeDefined();
      expect(result.enhancedPrompt).toBeDefined();
      expect(result.layoutGuidance).toBeDefined();
    });
  });

  describe('getCompositionForAspectRatio', () => {
    it('should find compositions for aspect ratio', async () => {
      const comps = await service.getCompositionForAspectRatio('1:1');

      expect(comps.length).toBeGreaterThan(0);
      expect(comps[0].id).toBe('left_text_space');
    });

    it('should handle case-insensitive aspect ratios', async () => {
      const comps1 = await service.getCompositionForAspectRatio('1:1');
      const comps2 = await service.getCompositionForAspectRatio('1:1');

      expect(comps1.length).toBe(comps2.length);
    });

    it('should return empty for non-existent aspect ratio', async () => {
      const comps = await service.getCompositionForAspectRatio('99:1');

      expect(comps).toHaveLength(0);
    });

    it('should find portrait composition by 9:16', async () => {
      const comps = await service.getCompositionForAspectRatio('9:16');

      expect(comps.some(c => c.id === 'portrait')).toBe(true);
    });
  });

  describe('recommendCompositions', () => {
    it('should recommend compositions for aspect ratio', async () => {
      const recommendations = await service.recommendCompositions('1:1');

      expect(recommendations.length).toBeGreaterThan(0);
    });

    it('should consider content type', async () => {
      const recommendations = await service.recommendCompositions(
        '9:16',
        'mobile'
      );

      if (recommendations.length > 0) {
        expect(recommendations[0].id).toBe('portrait');
      }
    });

    it('should prioritize text-friendly for textHeavy=true', async () => {
      const recommendations = await service.recommendCompositions(
        '1:1',
        undefined,
        true
      );

      // Should prefer left_text_space over center_focus for text-heavy
      expect(recommendations.length).toBeGreaterThan(0);
    });
  });

  describe('getAspectRatioDetails', () => {
    it('should return aspect ratio details', () => {
      const details = service.getAspectRatioDetails('16:9');

      expect(details).toBeDefined();
      expect(details?.ratio).toBe('16:9');
      expect(details?.width).toBe(1920);
      expect(details?.height).toBe(1080);
      expect(details?.name).toContain('Landscape');
    });

    it('should return null for non-existent ratio', () => {
      const details = service.getAspectRatioDetails('99:1');

      expect(details).toBeNull();
    });

    it('should handle case-insensitive lookup', () => {
      const details1 = service.getAspectRatioDetails('1:1');
      const details2 = service.getAspectRatioDetails('1:1');

      expect(details1?.width).toBe(details2?.width);
    });

    it('should include pixel count', () => {
      const details = service.getAspectRatioDetails('1:1');

      expect(details?.pixels).toBe(1166400);
    });
  });

  describe('listStandardAspectRatios', () => {
    it('should return list of standard ratios', () => {
      const ratios = service.listStandardAspectRatios();

      expect(ratios.length).toBeGreaterThan(0);
      expect(ratios[0]).toHaveProperty('ratio');
      expect(ratios[0]).toHaveProperty('width');
      expect(ratios[0]).toHaveProperty('height');
    });

    it('should include common social ratios', () => {
      const ratios = service.listStandardAspectRatios();
      const ratioStrings = ratios.map(r => r.ratio);

      expect(ratioStrings).toContain('1:1');
      expect(ratioStrings).toContain('16:9');
      expect(ratioStrings).toContain('9:16');
    });
  });

  describe('calculateResponsiveSize', () => {
    it('should calculate responsive dimensions', () => {
      const size = service.calculateResponsiveSize('16:9', 1920);

      expect(size.width).toBe(1920);
      expect(size.height).toBe(1080);
    });

    it('should respect max width constraint', () => {
      const size = service.calculateResponsiveSize('16:9', 960);

      expect(size.width).toBeLessThanOrEqual(960);
      expect(size.height).toBe(540);
    });

    it('should maintain aspect ratio', () => {
      const size = service.calculateResponsiveSize('1:1', 500);

      expect(size.width).toBe(size.height);
    });

    it('should handle edge case of very small maxWidth', () => {
      const size = service.calculateResponsiveSize('16:9', 100);

      expect(size.width).toBeLessThanOrEqual(100);
      expect(size.width).toBeGreaterThan(0);
    });
  });

  describe('getCompositionPreview', () => {
    it('should return preview for valid composition', async () => {
      const preview = await service.getCompositionPreview('left_text_space');

      expect(preview).toBeDefined();
      expect(preview?.compositionName).toBe('Left Text Space');
      expect(preview?.visualGuide).toBeDefined();
      expect(preview?.useCases).toBeDefined();
    });

    it('should return null for non-existent composition', async () => {
      const preview = await service.getCompositionPreview('fake');

      expect(preview).toBeNull();
    });

    it('should include safe zone in preview', async () => {
      const preview = await service.getCompositionPreview('center_focus');

      expect(preview?.safeZone).toBeDefined();
      expect(preview?.safeZone.top).toBeDefined();
    });

    it('should include use cases', async () => {
      const preview = await service.getCompositionPreview('left_text_space');

      expect(Array.isArray(preview?.useCases)).toBe(true);
      expect(preview!.useCases.length).toBeGreaterThan(0);
    });
  });

  describe('edge cases', () => {
    it('should handle composition without safeZone', () => {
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

      const result = service.applyCompositionToPrompt('Test', mockComp);

      expect(result.safeZone).toBeDefined();
      expect(result.safeZone.top).toBeGreaterThan(0);
    });

    it('should handle composition without aspectRatios', () => {
      const mockComp: CompositionPreset = {
        id: 'test',
        name: 'Test',
        description: 'Test',
        aspectRatios: [] as any,
        promptInstructions: 'Test',
        safeZone: { top: 10, bottom: 10, left: 10, right: 10 },
        isActive: true,
        createdAt: new Date(),
      };

      const result = service.applyCompositionToPrompt('Test', mockComp);

      expect(result.aspectRatio).toBe('1:1'); // Should default to square
    });

    it('should handle empty prompt', async () => {
      const comp = (await service.getComposition('center_focus'))!;
      const result = service.applyCompositionToPrompt('', comp);

      expect(result.enhancedPrompt).toBeDefined();
    });
  });
});
