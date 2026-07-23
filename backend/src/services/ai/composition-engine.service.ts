import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { PresetService } from './preset.service.js';
import type { CompositionPreset } from '@prisma/client';

const CompositionApplicationSchema = z.object({
  basePrompt: z.string(),
  compositionId: z.string(),
  compositionName: z.string(),
  aspectRatio: z.string(),
  promptInstructions: z.string(),
  safeZone: z.object({
    top: z.number(),
    bottom: z.number(),
    left: z.number(),
    right: z.number(),
  }),
  enhancedPrompt: z.string(),
  layoutGuidance: z.string(),
});

export type CompositionApplication = z.infer<typeof CompositionApplicationSchema>;

const AspectRatioSchema = z.object({
  ratio: z.string(),
  width: z.number(),
  height: z.number(),
  pixels: z.number(),
  name: z.string(),
});

export type AspectRatio = z.infer<typeof AspectRatioSchema>;

const CompositionPreviewSchema = z.object({
  compositionId: z.string(),
  compositionName: z.string(),
  description: z.string(),
  aspectRatios: z.array(z.string()),
  safeZone: z.object({
    top: z.number(),
    bottom: z.number(),
    left: z.number(),
    right: z.number(),
  }),
  visualGuide: z.string(),
  useCases: z.array(z.string()),
});

export type CompositionPreview = z.infer<typeof CompositionPreviewSchema>;

export class CompositionEngineService {
  private presetService: PresetService;

  // Standard aspect ratios with pixel dimensions
  private STANDARD_ASPECT_RATIOS: AspectRatio[] = [
    { ratio: '1:1', width: 1080, height: 1080, pixels: 1166400, name: 'Instagram Post' },
    { ratio: '16:9', width: 1920, height: 1080, pixels: 2073600, name: 'Landscape/YouTube' },
    { ratio: '9:16', width: 1080, height: 1920, pixels: 2073600, name: 'Mobile/Story' },
    { ratio: '4:5', width: 1080, height: 1350, pixels: 1458000, name: 'Instagram Feed' },
    { ratio: '1.91:1', width: 1200, height: 628, pixels: 753600, name: 'LinkedIn' },
  ];

  constructor() {
    this.presetService = new PresetService();
  }

  async listCompositions(): Promise<CompositionPreset[]> {
    return this.presetService.getCompositionPresets();
  }

  async getComposition(compositionId: string): Promise<CompositionPreset | null> {
    return this.presetService.getCompositionPresetById(compositionId);
  }

  async validateComposition(compositionId: string): Promise<{
    valid: boolean;
    message?: string;
    metadata?: CompositionPreset;
  }> {
    const composition = await this.getComposition(compositionId);

    if (!composition) {
      return {
        valid: false,
        message: `Composition "${compositionId}" not found`,
      };
    }

    if (!composition.isActive) {
      return {
        valid: false,
        message: `Composition "${compositionId}" is not active`,
      };
    }

    // Validate required fields
    if (!composition.name || !composition.promptInstructions) {
      return {
        valid: false,
        message: `Composition "${compositionId}" is missing required fields`,
      };
    }

    return {
      valid: true,
      metadata: composition,
    };
  }

  applyCompositionToPrompt(
    basePrompt: string,
    composition: CompositionPreset,
    selectedAspectRatio?: string
  ): CompositionApplication {
    // Determine aspect ratio (use first available or provided)
    const aspectRatio =
      selectedAspectRatio ||
      ((composition.aspectRatios as string[]) || [])[0] ||
      '1:1';

    // Get safe zone for this composition
    const safeZone = this.calculateSafeZone(composition);

    // Build layout guidance
    const layoutGuidance = this.buildLayoutGuidance(composition, aspectRatio);

    // Build enhanced prompt with composition instructions
    const enhancedPrompt =
      basePrompt +
      '\n\nComposition Requirements:\n' +
      `• Layout: ${composition.promptInstructions}\n` +
      `• Aspect Ratio: ${aspectRatio}\n` +
      `• Safe Zone for Text: Top ${safeZone.top}%, Bottom ${safeZone.bottom}%, ` +
      `Left ${safeZone.left}%, Right ${safeZone.right}%\n` +
      layoutGuidance;

    return CompositionApplicationSchema.parse({
      basePrompt,
      compositionId: composition.id,
      compositionName: composition.name,
      aspectRatio,
      promptInstructions: composition.promptInstructions,
      safeZone,
      enhancedPrompt,
      layoutGuidance,
    });
  }

  async getCompositionForAspectRatio(
    aspectRatio: string
  ): Promise<CompositionPreset[]> {
    const compositions = await this.listCompositions();

    return compositions.filter(comp => {
      const aspectRatios = (comp.aspectRatios as string[]) || [];
      return aspectRatios.some(ar => ar.toLowerCase() === aspectRatio.toLowerCase());
    });
  }

  async getCompositionPreview(
    compositionId: string
  ): Promise<CompositionPreview | null> {
    const composition = await this.getComposition(compositionId);
    if (!composition) return null;

    const useCases = this.getCompositionUseCases(compositionId);
    const visualGuide = this.generateVisualGuide(composition);

    return CompositionPreviewSchema.parse({
      compositionId: composition.id,
      compositionName: composition.name,
      description: composition.description || '',
      aspectRatios: (composition.aspectRatios as string[]) || [],
      safeZone: this.calculateSafeZone(composition),
      visualGuide,
      useCases,
    });
  }

  async recommendCompositions(
    aspectRatio: string,
    contentType?: string,
    textHeavy?: boolean
  ): Promise<CompositionPreset[]> {
    const compositions = await this.listCompositions();
    const candidates: Array<{ comp: CompositionPreset; score: number }> = [];

    for (const comp of compositions) {
      let score = 0;
      const aspectRatios = (comp.aspectRatios as string[]) || [];

      // Aspect ratio match (primary)
      if (aspectRatios.some(ar => ar.toLowerCase() === aspectRatio.toLowerCase())) {
        score += 0.5;
      }

      // Content type match
      if (contentType) {
        if (this.isCompositionSuitableForContent(comp.id, contentType)) {
          score += 0.3;
        }
      }

      // Text heavy consideration
      if (textHeavy && this.isCompositionGoodForText(comp.id)) {
        score += 0.2;
      }

      if (score > 0) {
        candidates.push({ comp, score });
      }
    }

    // Sort by score descending
    return candidates
      .sort((a, b) => b.score - a.score)
      .map(c => c.comp);
  }

  getAspectRatioDetails(aspectRatio: string): AspectRatio | null {
    return (
      this.STANDARD_ASPECT_RATIOS.find(
        ar => ar.ratio.toLowerCase() === aspectRatio.toLowerCase()
      ) || null
    );
  }

  listStandardAspectRatios(): AspectRatio[] {
    return this.STANDARD_ASPECT_RATIOS;
  }

  calculateResponsiveSize(
    aspectRatio: string,
    maxWidth: number
  ): { width: number; height: number } {
    const details = this.getAspectRatioDetails(aspectRatio);
    if (!details) {
      return { width: maxWidth, height: maxWidth }; // Fallback to square
    }

    const width = Math.min(maxWidth, details.width);
    const height = Math.round((width / details.width) * details.height);

    return { width, height };
  }

  private calculateSafeZone(composition: CompositionPreset): {
    top: number;
    bottom: number;
    left: number;
    right: number;
  } {
    const safeZone = composition.safeZone;

    if (safeZone && typeof safeZone === 'object') {
      return {
        top: (safeZone as any).top || 10,
        bottom: (safeZone as any).bottom || 10,
        left: (safeZone as any).left || 10,
        right: (safeZone as any).right || 10,
      };
    }

    // Default safe zones based on composition type
    const defaults: { [key: string]: any } = {
      left_text_space: { top: 10, bottom: 10, left: 5, right: 50 },
      right_text_space: { top: 10, bottom: 10, left: 50, right: 5 },
      center_focus: { top: 15, bottom: 15, left: 15, right: 15 },
      top_focus: { top: 5, bottom: 40, left: 10, right: 10 },
      bottom_focus: { top: 40, bottom: 5, left: 10, right: 10 },
      portrait: { top: 10, bottom: 10, left: 8, right: 8 },
      landscape: { top: 8, bottom: 8, left: 10, right: 10 },
      square: { top: 10, bottom: 10, left: 10, right: 10 },
    };

    return defaults[composition.id] || { top: 10, bottom: 10, left: 10, right: 10 };
  }

  private buildLayoutGuidance(
    composition: CompositionPreset,
    aspectRatio: string
  ): string {
    const guidances: { [key: string]: string } = {
      left_text_space:
        'Subject fills right 60% of frame, leaving left 40% clear for text overlay.',
      right_text_space:
        'Subject fills left 60% of frame, leaving right 40% clear for text overlay.',
      center_focus:
        'Place main subject in center with clear space in all corners for text.',
      top_focus:
        'Subject occupies top half, bottom half should be clear and clean.',
      bottom_focus:
        'Subject occupies bottom half, top half should be clear and clean.',
      portrait: 'Vertical orientation (9:16) optimized for mobile display.',
      landscape: 'Horizontal orientation (16:9) optimized for landscape display.',
      square: 'Square composition (1:1) balanced on all sides.',
    };

    return (
      '\n• Detailed guidance: ' +
      (guidances[composition.id] ||
        `Optimize for ${aspectRatio} aspect ratio with clear text overlay space.`)
    );
  }

  private isCompositionSuitableForContent(
    compositionId: string,
    contentType: string
  ): boolean {
    const contentSuitability: { [key: string]: string[] } = {
      left_text_space: ['product', 'hero', 'banner'],
      right_text_space: ['product', 'hero', 'banner'],
      center_focus: ['portrait', 'product', 'feature'],
      top_focus: ['quote', 'title', 'header'],
      bottom_focus: ['landscape', 'nature', 'scene'],
      portrait: ['mobile', 'story', 'vertical'],
      landscape: ['video', 'banner', 'wide'],
      square: ['social', 'feed', 'thumbnail'],
    };

    const suitable = contentSuitability[compositionId] || [];
    return suitable.some(type =>
      type.toLowerCase().includes(contentType.toLowerCase()) ||
      contentType.toLowerCase().includes(type.toLowerCase())
    );
  }

  private isCompositionGoodForText(compositionId: string): boolean {
    const textFriendly = [
      'left_text_space',
      'right_text_space',
      'top_focus',
      'bottom_focus',
    ];
    return textFriendly.includes(compositionId);
  }

  private getCompositionUseCases(compositionId: string): string[] {
    const useCases: { [key: string]: string[] } = {
      left_text_space: [
        'Product showcases',
        'Hero images with text',
        'Social media posts',
      ],
      right_text_space: [
        'Product showcases',
        'Hero images with text',
        'Magazine layouts',
      ],
      center_focus: [
        'Portrait photography',
        'Featured products',
        'Focus shots',
      ],
      top_focus: [
        'Landscape backgrounds',
        'Quote graphics',
        'Header images',
      ],
      bottom_focus: [
        'Nature photography',
        'Scenic backgrounds',
        'Landscape images',
      ],
      portrait: [
        'Mobile app previews',
        'Instagram stories',
        'Mobile ads',
      ],
      landscape: [
        'Video thumbnails',
        'YouTube banners',
        'Wide displays',
      ],
      square: [
        'Instagram feeds',
        'Social media thumbnails',
        'Avatar images',
      ],
    };

    return useCases[compositionId] || ['General purpose'];
  }

  private generateVisualGuide(composition: CompositionPreset): string {
    const guides: { [key: string]: string } = {
      left_text_space:
        '┌─────────┬───────────────┐\n│ Text    │               │\n│ Space   │   Subject     │\n│ 40%     │   60%         │\n└─────────┴───────────────┘',
      right_text_space:
        '┌───────────────┬─────────┐\n│               │ Text    │\n│   Subject     │ Space   │\n│   60%         │ 40%     │\n└───────────────┴─────────┘',
      center_focus:
        '┌───────────────┐\n│               │\n│  [ Subject ]  │\n│               │\n└───────────────┘',
      top_focus:
        '┌───────────────┐\n│   Subject     │\n├───────────────┤\n│  Text Space   │\n└───────────────┘',
      bottom_focus:
        '┌───────────────┐\n│  Text Space   │\n├───────────────┤\n│   Subject     │\n└───────────────┘',
      portrait:
        '┌──────┐\n│      │\n│  9   │\n│ ─── │\n│  16  │\n│      │\n└──────┘',
      landscape:
        '┌───────────────┐\n│   16:9        │\n└───────────────┘',
      square:
        '┌──────────┐\n│          │\n│  1:1     │\n│          │\n└──────────┘',
    };

    return guides[composition.id] || 'Flexible layout composition';
  }
}
