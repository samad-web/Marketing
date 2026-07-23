import { z } from 'zod';
import axios from 'axios';
import sharp from 'sharp';
import { env } from '../../config/env.js';
import { logger } from '../../lib/logger.js';
import { concurrentLimiter } from '../../lib/concurrent-limiter.js';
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

/** Check if an error is retryable (transient failures). */
function isRetryableError(err: unknown): boolean {
  if (!axios.isAxiosError(err)) return false;
  const status = err.response?.status;
  // Retry on rate limit (429) and server errors (5xx), NOT on auth/bad request errors
  return (
    status === 429 ||
    (status !== undefined && status >= 500) ||
    err.code === 'ECONNREFUSED' ||
    err.code === 'ETIMEDOUT' ||
    err.code === 'ENOTFOUND'
  );
}

/** Delay helper for retry backoff. */
function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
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
   * Call OpenAI image generation API with exponential backoff retry logic.
   */
  private async generateOpenAIWithRetry(
    prompt: string,
    targetWidth: number,
    targetHeight: number,
    maxAttempts = 3,
    initialDelayMs = 1000,
    maxDelayMs = 30000,
  ): Promise<{ imageBuffer: Buffer; attempts: number }> {
    let lastErr: Error | undefined;
    const openaiSize = getOpenAISizeFor(targetWidth, targetHeight);

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        // Acquire concurrent permit before calling OpenAI
        const imageBuffer = await concurrentLimiter.run('openai', () =>
          this.callOpenAIAPI(prompt, openaiSize),
        );

        return { imageBuffer, attempts: attempt + 1 };
      } catch (err) {
        lastErr = err as Error;

        const isRetryable = isRetryableError(err);
        const isLastAttempt = attempt === maxAttempts - 1;

        if (!isRetryable || isLastAttempt) {
          logger.error('OpenAI image generation failed', {
            attempt: attempt + 1,
            maxAttempts,
            promptLength: prompt.length,
            size: openaiSize,
            isRetryable,
            error: lastErr.message,
          });
          throw lastErr;
        }

        // Exponential backoff with jitter
        const baseDelay = initialDelayMs * Math.pow(2, attempt);
        const jitter = Math.random() * 1000;
        const delayMs = Math.min(baseDelay + jitter, maxDelayMs);

        logger.info('OpenAI image generation retrying', {
          attempt: attempt + 1,
          maxAttempts,
          delayMs: Math.round(delayMs),
          error: lastErr.message,
        });

        await delay(delayMs);
      }
    }

    throw lastErr || new Error('OpenAI image generation failed after all retries');
  }

  /**
   * Call OpenAI images/generations API directly.
   */
  private async callOpenAIAPI(prompt: string, size: string): Promise<Buffer> {
    try {
      const response = await axios.post(
        'https://api.openai.com/v1/images/generations',
        {
          model: this.getActiveModel(),
          prompt,
          size,
          quality: env.openai.imageQuality,
          n: 1,
          response_format: 'b64_json',
        },
        {
          headers: {
            Authorization: `Bearer ${env.openai.apiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: 120_000,
        },
      );

      const b64 = response.data?.data?.[0]?.b64_json as string | undefined;
      if (!b64) {
        throw new Error('OpenAI returned no image data');
      }

      return Buffer.from(b64, 'base64');
    } catch (err) {
      // Extract OpenAI's error message for better debugging
      if (axios.isAxiosError(err)) {
        const msg = (err.response?.data as { error?: { message?: string } })?.error?.message;
        throw new Error(`OpenAI API error: ${msg ?? err.message}`);
      }
      throw err;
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

      // Check file size is reasonable (not completely blank/corrupted)
      if (imageBuffer.length < 5000) {
        issues.push('Image too small (likely blank or corrupted)');
      }
      if (imageBuffer.length > 50 * 1024 * 1024) {
        issues.push('Image too large (>50MB)');
      }

      return {
        valid: issues.length === 0,
        issues,
      };
    } catch (err) {
      return {
        valid: false,
        issues: [`Validation error: ${String(err)}`],
      };
    }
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
