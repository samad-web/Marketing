import { z } from 'zod';
import sharp from 'sharp';
import { env } from '../../config/env.js';
import { logger } from '../../lib/logger.js';
import { concurrentLimiter } from '../../lib/concurrent-limiter.js';
import { unifiedOpenAI } from '../../lib/unified-openai.service.js';
import type { StylePreset, CompositionPreset } from '@prisma/client';

const GenerationContextSchema = z.object({
  userPrompt: z.string(),
  stylePreset: z.object({
    colorTone: z.string().nullable(),
    photographyStyle: z.string().nullable(),
    composition: z.string().nullable(),
  }).optional(),
  compositionPreset: z.object({
    promptInstructions: z.string().nullable(),
    aspectRatios: z.array(z.string()).nullable(),
    safeZone: z.object({
      top: z.number(),
      bottom: z.number(),
      left: z.number(),
      right: z.number(),
    }).nullable(),
  }).optional(),
  brandPersonality: z.string().optional(),
  industryContext: z.string().optional(),
});

export type GenerationContext = z.infer<typeof GenerationContextSchema>;

const GenerationResultSchema = z.object({
  imageBuffer: z.instanceof(Buffer),
  generatedAt: z.date(),
  prompt: z.string(),
  model: z.string(),
  size: z.string(),
  quality: z.string(),
  attempts: z.number(),
  finalResolution: z.object({
    width: z.number(),
    height: z.number(),
  }),
  containedDimensions: z.object({
    width: z.number(),
    height: z.number(),
  }),
  metadata: z.object({
    hasStyle: z.boolean(),
    hasComposition: z.boolean(),
    hasBrandContext: z.boolean(),
    hasIndustryContext: z.boolean(),
  }),
});

export type GenerationResult = z.infer<typeof GenerationResultSchema>;

/** OpenAI supports these output sizes — pick the closest by orientation. */
function getOpenAISizeFor(width: number, height: number): '1024x1024' | '1536x1024' | '1024x1536' {
  const ratio = width / height;
  if (ratio > 1.2) return '1536x1024'; // landscape
  if (ratio < 0.83) return '1024x1536'; // portrait
  return '1024x1024'; // square-ish
}

export class OpenAIImageGeneratorService {
  isConfigured(): boolean {
    return Boolean(env.openai.apiKey);
  }

  getActiveModel(): string {
    return env.openai.imageModel;
  }

  /**
   * Generate an image with full context (style, composition, brand, industry).
   * Handles prompt enhancement, OpenAI API call with retries, and image resizing.
   */
  async generateStructuredImage(
    context: GenerationContext,
    targetWidth: number,
    targetHeight: number,
  ): Promise<GenerationResult> {
    if (!this.isConfigured()) {
      throw new Error('No AI image key set — add OPENAI_API_KEY to backend/.env');
    }

    // Validate input
    GenerationContextSchema.parse(context);

    // Build enhanced prompt from context
    const enhancedPrompt = this.buildEnhancedPrompt(context);

    // Log what we're generating
    logger.info('Starting structured image generation', {
      promptLength: enhancedPrompt.length,
      targetResolution: `${targetWidth}x${targetHeight}`,
      hasStyle: !!context.stylePreset,
      hasComposition: !!context.compositionPreset,
      hasContext: !!context.brandPersonality || !!context.industryContext,
    });

    // Call OpenAI with retries
    const startTime = Date.now();
    const { imageBuffer, attempts } = await this.generateOpenAIWithRetry(
      enhancedPrompt,
      targetWidth,
      targetHeight,
    );

    // Resize to target dimensions using 'contain' (preserves entire image, adds padding)
    const containedBuffer = await this.resizeImageWithPadding(
      imageBuffer,
      targetWidth,
      targetHeight,
    );

    const result: GenerationResult = GenerationResultSchema.parse({
      imageBuffer: containedBuffer,
      generatedAt: new Date(),
      prompt: context.userPrompt, // Original user prompt (not enhanced)
      model: this.getActiveModel(),
      size: getOpenAISizeFor(targetWidth, targetHeight),
      quality: env.openai.imageQuality,
      attempts,
      finalResolution: { width: targetWidth, height: targetHeight },
      containedDimensions: { width: targetWidth, height: targetHeight },
      metadata: {
        hasStyle: !!context.stylePreset,
        hasComposition: !!context.compositionPreset,
        hasBrandContext: !!context.brandPersonality,
        hasIndustryContext: !!context.industryContext,
      },
    });

    const duration = Date.now() - startTime;
    logger.info('Image generation succeeded', {
      durationMs: duration,
      attempts,
      bufferSize: containedBuffer.length,
      model: result.model,
    });

    return result;
  }

  /**
   * Simple text-to-image generation (backward compatible).
   * No style/composition enhancement.
   */
  async generateSimpleImage(
    prompt: string,
    targetWidth: number,
    targetHeight: number,
  ): Promise<GenerationResult> {
    return this.generateStructuredImage(
      { userPrompt: prompt },
      targetWidth,
      targetHeight,
    );
  }

  /**
   * Build enhanced prompt from all context (style, composition, brand, industry).
   * Maintains user prompt as core, augments with technical requirements.
   */
  private buildEnhancedPrompt(context: GenerationContext): string {
    const parts: string[] = [context.userPrompt];

    // Add style guidance if available
    if (context.stylePreset) {
      const style = context.stylePreset;
      const styleGuidance: string[] = [];

      if (style.colorTone) {
        styleGuidance.push(`Color palette: ${style.colorTone}`);
      }
      if (style.photographyStyle) {
        styleGuidance.push(`Photography style: ${style.photographyStyle}`);
      }
      if (style.composition) {
        styleGuidance.push(`Visual composition: ${style.composition}`);
      }

      if (styleGuidance.length > 0) {
        parts.push(`\n\nStyle guidance: ${styleGuidance.join('. ')}.`);
      }
    }

    // Add composition guidance if available
    if (context.compositionPreset) {
      const comp = context.compositionPreset;
      if (comp.promptInstructions) {
        parts.push(`\n\nComposition requirement: ${comp.promptInstructions}`);
      }
    }

    // Add brand context if available
    if (context.brandPersonality) {
      parts.push(`\n\nBrand personality: ${context.brandPersonality}`);
    }

    // Add industry context if available
    if (context.industryContext) {
      parts.push(`\n\nIndustry context: Optimized for ${context.industryContext}`);
    }

    // Add hard constraints (ALWAYS included, never override)
    parts.push(
      '\n\nTechnical constraints:\n' +
      '• No text in image (all text will be overlaid separately)\n' +
      '• No logos or watermarks (logos will be added via overlay)\n' +
      '• No embedded text or graphics (pure visual/photographic content)\n' +
      '• Commercial photography quality\n' +
      '• Professional and polished appearance',
    );

    return parts.join('');
  }

  /**
   * Call OpenAI image generation API via unified wrapper.
   * Retry logic is handled by unified wrapper.
   */
  private async generateOpenAIWithRetry(
    prompt: string,
    targetWidth: number,
    targetHeight: number,
  ): Promise<{ imageBuffer: Buffer; attempts: number }> {
    const openaiSize = getOpenAISizeFor(targetWidth, targetHeight);

    try {
      // Use unified wrapper (includes retry logic)
      const result = await concurrentLimiter.run('openai', () =>
        unifiedOpenAI.generateImage({
          prompt,
          size: openaiSize,
          quality: (env.openai.imageQuality as 'standard' | 'hd') || 'standard',
          n: 1,
          responseFormat: 'b64_json',
        }),
      );

      if (!result.success || !result.data) {
        throw new Error(result.error?.message || 'OpenAI returned no image data');
      }

      const b64 = result.data.data[0].b64_json;
      if (!b64) {
        throw new Error('OpenAI returned no image data');
      }

      return {
        imageBuffer: Buffer.from(b64, 'base64'),
        attempts: result.metadata.retryCount + 1,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`OpenAI image generation failed: ${msg}`);
    }
  }

  /**
   * Resize image to target dimensions using 'contain' (preserves entire image, adds padding).
   * This prevents cutting off important content (faces, text) when aspect ratios don't match.
   */
  private async resizeImageWithPadding(
    imageBuffer: Buffer,
    targetWidth: number,
    targetHeight: number,
  ): Promise<Buffer> {
    return sharp(imageBuffer)
      .resize(targetWidth, targetHeight, {
        fit: 'contain',
        position: 'center',
        background: { r: 255, g: 255, b: 255, alpha: 1 }, // white padding
      })
      .png()
      .toBuffer();
  }

  /**
   * Get safe zone information from composition for image layout guidance.
   * Used by image validation and overlay placement systems.
   */
  getSafeZone(composition: CompositionPreset): { top: number; bottom: number; left: number; right: number } {
    const safeZone = composition.safeZone;

    if (safeZone && typeof safeZone === 'object') {
      return {
        top: (safeZone as any).top ?? 10,
        bottom: (safeZone as any).bottom ?? 10,
        left: (safeZone as any).left ?? 10,
        right: (safeZone as any).right ?? 10,
      };
    }

    // Fallback defaults
    return { top: 10, bottom: 10, left: 10, right: 10 };
  }

  /**
   * Validate that image conforms to requirements (no text, proper dimensions, etc).
   * Used before uploading to Drive or delivering to user.
   * Currently basic validation; enhanced in Phase 9.
   */
  async validateGeneratedImage(imageBuffer: Buffer, expectedWidth: number, expectedHeight: number): Promise<{
    valid: boolean;
    issues: string[];
  }> {
    const issues: string[] = [];

    // Size sanity checks first: they need no decoding, and a blank or truncated
    // response is exactly the case where sharp throws — reporting "too small"
    // beats surfacing an opaque decoder error.
    if (imageBuffer.length < 5000) {
      issues.push('Image too small (likely blank or corrupted)');
    }
    if (imageBuffer.length > 50 * 1024 * 1024) {
      issues.push('Image too large (>50MB)');
    }

    try {
      // Get image metadata
      const metadata = await sharp(imageBuffer).metadata();

      // Check dimensions match expected
      if (metadata.width !== expectedWidth) {
        issues.push(`Width mismatch: expected ${expectedWidth}, got ${metadata.width}`);
      }
      if (metadata.height !== expectedHeight) {
        issues.push(`Height mismatch: expected ${expectedHeight}, got ${metadata.height}`);
      }

      // Check format is PNG
      if (metadata.format !== 'png') {
        issues.push(`Format is ${metadata.format}, expected png`);
      }
    } catch (err) {
      issues.push(`Validation error: ${String(err)}`);
    }

    return {
      valid: issues.length === 0,
      issues,
    };
  }

  /**
   * Log that AI image generation is not available (informational).
   */
  logUnavailable(): void {
    if (!this.isConfigured()) {
      logger.warn('AI image generation requested but no API key configured (OPENAI_API_KEY)');
    }
  }
}
