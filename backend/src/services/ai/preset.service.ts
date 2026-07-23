import { prisma } from '../../lib/prisma.js';
import type { StylePreset, CompositionPreset } from '@prisma/client';

export class PresetService {
  // Style presets cache
  private stylePresetsCache: StylePreset[] | null = null;
  private compositionPresetsCache: CompositionPreset[] | null = null;

  async getStylePresets(): Promise<StylePreset[]> {
    if (this.stylePresetsCache) {
      return this.stylePresetsCache;
    }

    const presets = await prisma.stylePreset.findMany({
      where: { isActive: true },
    });

    this.stylePresetsCache = presets;
    return presets;
  }

  async getCompositionPresets(): Promise<CompositionPreset[]> {
    if (this.compositionPresetsCache) {
      return this.compositionPresetsCache;
    }

    const presets = await prisma.compositionPreset.findMany({
      where: { isActive: true },
    });

    this.compositionPresetsCache = presets;
    return presets;
  }

  async getStylePresetById(id: string): Promise<StylePreset | null> {
    return prisma.stylePreset.findUnique({
      where: { id },
    });
  }

  async getCompositionPresetById(id: string): Promise<CompositionPreset | null> {
    return prisma.compositionPreset.findUnique({
      where: { id },
    });
  }

  async getIndustrySpecificStyles(industryNames: string[]): Promise<StylePreset[]> {
    const presets = await this.getStylePresets();

    return presets.filter(preset => {
      if (!preset.applicableIndustries || preset.applicableIndustries.length === 0) {
        return false;
      }

      return industryNames.some(industry =>
        (preset.applicableIndustries as string[]).some(applicable =>
          applicable.toLowerCase().includes(industry.toLowerCase())
        )
      );
    });
  }

  async createStylePreset(data: Omit<StylePreset, 'id' | 'createdAt' | 'isActive'>): Promise<StylePreset> {
    const preset = await prisma.stylePreset.create({
      data: {
        ...data,
        isActive: true,
      },
    });

    // Invalidate cache
    this.stylePresetsCache = null;
    return preset;
  }

  async createCompositionPreset(data: Omit<CompositionPreset, 'id' | 'createdAt' | 'isActive'>): Promise<CompositionPreset> {
    const preset = await prisma.compositionPreset.create({
      data: {
        name: data.name,
        description: data.description,
        safeZone: data.safeZone || undefined,
        aspectRatios: data.aspectRatios,
        promptInstructions: data.promptInstructions,
        isActive: true,
      },
    });

    // Invalidate cache
    this.compositionPresetsCache = null;
    return preset;
  }

  async seedPresets(): Promise<void> {
    // Check if presets already exist
    const existingStyles = await prisma.stylePreset.findFirst();
    if (existingStyles) {
      return; // Already seeded
    }

    const stylePresets = [
      {
        id: 'luxury',
        name: 'Luxury',
        description: 'High-end, sophisticated, minimal text',
        colorTone: 'warm golds, deep blacks, rich textures',
        photographyStyle: 'premium, studio-lit, high contrast',
        composition: 'minimalist, balanced negative space',
        promptKeywords: ['luxurious', 'sophisticated', 'premium', 'elegant'],
        applicableIndustries: ['jewelry', 'finance', 'real_estate', 'fashion'],
      },
      {
        id: 'premium',
        name: 'Premium',
        description: 'High-quality, professional aesthetic',
        colorTone: 'deep jewel tones, metallic accents',
        photographyStyle: 'professional, well-lit, sharp focus',
        composition: 'balanced, clean lines',
        promptKeywords: ['premium', 'quality', 'professional', 'refined'],
        applicableIndustries: ['technology', 'healthcare', 'finance', 'jewelry'],
      },
      {
        id: 'corporate',
        name: 'Corporate',
        description: 'Professional, trustworthy, authoritative',
        colorTone: 'blues, grays, whites',
        photographyStyle: 'corporate, bright, professional',
        composition: 'structured, organized',
        promptKeywords: ['professional', 'corporate', 'business', 'trustworthy'],
        applicableIndustries: ['technology', 'finance', 'manufacturing', 'healthcare'],
      },
      {
        id: 'minimal',
        name: 'Minimal',
        description: 'Clean, simple, focus on essentials',
        colorTone: 'whites, grays, single accent color',
        photographyStyle: 'simple, uncluttered, stark',
        composition: 'lots of negative space',
        promptKeywords: ['minimal', 'clean', 'simple', 'modern'],
        applicableIndustries: ['technology', 'design', 'fashion'],
      },
      {
        id: 'editorial',
        name: 'Editorial',
        description: 'Magazine-style, artistic, storytelling',
        colorTone: 'varied, dramatic, artistic',
        photographyStyle: 'artistic, editorial, narrative',
        composition: 'dynamic, layered',
        promptKeywords: ['editorial', 'artistic', 'creative', 'magazine'],
        applicableIndustries: ['interior_design', 'fashion', 'restaurant'],
      },
      {
        id: 'industrial',
        name: 'Industrial',
        description: 'Raw, authentic, mechanical',
        colorTone: 'grays, blacks, metallics',
        photographyStyle: 'raw, authentic, functional',
        composition: 'structured, bold',
        promptKeywords: ['industrial', 'authentic', 'bold', 'mechanical'],
        applicableIndustries: ['manufacturing', 'construction', 'fitness'],
      },
      {
        id: 'elegant',
        name: 'Elegant',
        description: 'Refined, graceful, sophisticated',
        colorTone: 'soft pastels, golds, pearls',
        photographyStyle: 'refined, soft-lit, dreamy',
        composition: 'flowing, balanced',
        promptKeywords: ['elegant', 'refined', 'graceful', 'sophisticated'],
        applicableIndustries: ['jewelry', 'real_estate', 'interior_design', 'finance'],
      },
      {
        id: 'modern',
        name: 'Modern',
        description: 'Contemporary, forward-thinking, trendy',
        colorTone: 'bold colors, gradients, neon accents',
        photographyStyle: 'contemporary, dynamic, vibrant',
        composition: 'asymmetrical, bold',
        promptKeywords: ['modern', 'contemporary', 'trendy', 'bold'],
        applicableIndustries: ['technology', 'fitness', 'retail', 'restaurant'],
      },
      {
        id: 'playful',
        name: 'Playful',
        description: 'Fun, energetic, approachable',
        colorTone: 'bright, varied, saturated',
        photographyStyle: 'fun, energetic, vibrant',
        composition: 'dynamic, lively',
        promptKeywords: ['playful', 'fun', 'energetic', 'approachable'],
        applicableIndustries: ['fitness', 'education', 'restaurant', 'retail'],
      },
    ];

    const compositionPresets = [
      {
        id: 'left_text_space',
        name: 'Left Text Space',
        description: 'Subject on right, text overlay space on left',
        aspectRatios: ['1:1', '9:16', '16:9'],
        promptInstructions: 'Left 40% clear for text overlay, subject fills right 60%',
        safeZone: { top: 10, bottom: 10, left: 5, right: 50 },
      },
      {
        id: 'right_text_space',
        name: 'Right Text Space',
        description: 'Subject on left, text overlay space on right',
        aspectRatios: ['1:1', '9:16', '16:9'],
        promptInstructions: 'Right 40% clear for text overlay, subject fills left 60%',
        safeZone: { top: 10, bottom: 10, left: 50, right: 5 },
      },
      {
        id: 'center_focus',
        name: 'Center Focus',
        description: 'Subject centered with space for overlays',
        aspectRatios: ['1:1', '9:16', '16:9'],
        promptInstructions: 'Subject centered, create space for text/overlay in corners',
        safeZone: { top: 15, bottom: 15, left: 15, right: 15 },
      },
      {
        id: 'top_focus',
        name: 'Top Focus',
        description: 'Main subject at top, bottom for text',
        aspectRatios: ['1:1', '16:9'],
        promptInstructions: 'Subject at top half, bottom half clear for text',
        safeZone: { top: 5, bottom: 40, left: 10, right: 10 },
      },
      {
        id: 'bottom_focus',
        name: 'Bottom Focus',
        description: 'Main subject at bottom, top for text',
        aspectRatios: ['1:1', '16:9'],
        promptInstructions: 'Subject at bottom half, top half clear for text',
        safeZone: { top: 40, bottom: 5, left: 10, right: 10 },
      },
      {
        id: 'portrait',
        name: 'Portrait',
        description: 'Vertical orientation (9:16)',
        aspectRatios: ['9:16'],
        promptInstructions: 'Portrait orientation, optimize for vertical display',
        safeZone: { top: 10, bottom: 10, left: 8, right: 8 },
      },
      {
        id: 'landscape',
        name: 'Landscape',
        description: 'Horizontal orientation (16:9)',
        aspectRatios: ['16:9'],
        promptInstructions: 'Landscape orientation, optimize for horizontal display',
        safeZone: { top: 8, bottom: 8, left: 10, right: 10 },
      },
      {
        id: 'square',
        name: 'Square',
        description: 'Square orientation (1:1)',
        aspectRatios: ['1:1'],
        promptInstructions: 'Square composition, balanced on all sides',
        safeZone: { top: 10, bottom: 10, left: 10, right: 10 },
      },
    ];

    // Insert all presets
    for (const preset of stylePresets) {
      await prisma.stylePreset.create({
        data: {
          ...preset,
          isActive: true,
        },
      });
    }

    for (const preset of compositionPresets) {
      await prisma.compositionPreset.create({
        data: {
          ...preset,
          isActive: true,
        },
      });
    }

    // Clear caches
    this.stylePresetsCache = null;
    this.compositionPresetsCache = null;
  }
}
