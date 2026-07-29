import sharp from 'sharp';
import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';
import { concurrentLimiter } from '../lib/concurrent-limiter.js';
import { unifiedOpenAI } from '../lib/unified-openai.service.js';
import { retryWithBackoff, RetryWithBackoffError } from '../lib/retry-with-backoff.js';
import { RETRY_CONFIG_IMAGE } from '../config/retry.config.js';

/** gpt-image-1 only supports these output sizes — pick the closest by orientation. */
function aiSizeFor(width: number, height: number): '1024x1024' | '1536x1024' | '1024x1536' {
  const r = width / height;
  if (r > 1.2) return '1536x1024'; // landscape
  if (r < 0.83) return '1024x1536'; // portrait
  return '1024x1024'; // square-ish
}

export function activeModel(): string {
  return env.openai.imageModel;
}

export function aiConfigured(): boolean {
  return Boolean(env.openai.apiKey);
}

/**
 * Generate a poster image from a text prompt via OpenAI Images, then resize +
 * contain (preserve entire image with padding) to the exact target format.
 * Returns a PNG buffer.
 */
export async function generatePoster(prompt: string, width: number, height: number): Promise<Buffer> {
  if (!env.openai.apiKey) throw new Error('No AI image key set — add OPENAI_API_KEY to backend/.env');

  const raw = await generateOpenAiWithRetry(prompt, width, height);

  // Use 'contain' to preserve entire image (no cropping), add padding if needed
  // This prevents cutting off important content (faces, text) when aspect ratios don't match
  return sharp(raw)
    .resize(width, height, {
      fit: 'contain',
      background: { r: 255, g: 255, b: 255, alpha: 1 }, // white padding
    })
    .png()
    .toBuffer();
}

export interface RefImage {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
}

/**
 * Generate a poster from a text prompt AND one or more reference images, using
 * OpenAI's image **edits** endpoint (image-to-image). The references guide the
 * style/composition; the prompt drives the content. Result is contained (no crop)
 * to the exact target format. Returns a PNG buffer.
 */
export async function generatePosterFromRefs(
  prompt: string,
  refs: RefImage[],
  width: number,
  height: number,
): Promise<Buffer> {
  if (!env.openai.apiKey) throw new Error('No AI image key set — add OPENAI_API_KEY to backend/.env');
  if (!refs.length) {
    // No references → fall back to plain text-to-image generation.
    return generatePoster(prompt, width, height);
  }
  const raw = await editOpenAiWithRetry(prompt, refs, width, height);
  // Use 'contain' to preserve entire image (no cropping)
  return sharp(raw)
    .resize(width, height, {
      fit: 'contain',
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    })
    .png()
    .toBuffer();
}

/**
 * Image edit via unified OpenAI wrapper with exponential backoff retry
 */
async function editOpenAi(prompt: string, refs: RefImage[], width: number, height: number): Promise<Buffer> {
  const size = aiSizeFor(width, height);

  try {
    // Wrap the API call with exponential backoff retry logic
    const result = await retryWithBackoff(
      async () => {
        // Use unified wrapper
        // DALL-E 2 (edit endpoint) doesn't support 'hd' quality
        return await unifiedOpenAI.editImage({
          image: refs[0].buffer, // Use first reference as primary image
          prompt,
          mask: refs.length > 1 ? refs[1].buffer : undefined,
          size,
          quality: 'standard',
          n: 1,
          responseFormat: 'b64_json',
        });
      },
      RETRY_CONFIG_IMAGE,
    );

    if (!result.success || !result.data) {
      throw new Error(result.error?.message || 'OpenAI returned no image data');
    }

    const b64 = result.data.data[0].b64_json;
    if (!b64) throw new Error('OpenAI returned no image data');
    return Buffer.from(b64, 'base64');
  } catch (err) {
    if (err instanceof RetryWithBackoffError) {
      logger.error('Image edit failed after retries', {
        attempts: err.attempts,
        error: err.message,
      });
    }
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`OpenAI image edit failed: ${msg}`);
  }
}

/**
 * Retry wrapper for image edit
 */
async function editOpenAiWithRetry(
  prompt: string,
  refs: RefImage[],
  width: number,
  height: number,
): Promise<Buffer> {
  return concurrentLimiter.run('openai', () => editOpenAi(prompt, refs, width, height));
}

/**
 * Image generation via unified OpenAI wrapper with exponential backoff retry
 */
async function generateOpenAi(prompt: string, width: number, height: number): Promise<Buffer> {
  const size = aiSizeFor(width, height);
  const quality = size === '1024x1024' ? ((env.openai.imageQuality as 'standard' | 'hd') || 'standard') : 'standard';

  try {
    // Wrap the API call with exponential backoff retry logic
    const result = await retryWithBackoff(
      async () => {
        // Use unified wrapper
        return await unifiedOpenAI.generateImage({
          prompt,
          size,
          quality,
          n: 1,
          responseFormat: 'url',
        });
      },
      RETRY_CONFIG_IMAGE,
    );

    if (!result.success || !result.data) {
      throw new Error(result.error?.message || 'OpenAI returned no image data');
    }

    logger.info('OpenAI response data structure', {
      hasUrl: !!result.data.data[0]?.url,
      hasB64: !!result.data.data[0]?.b64_json,
      dataKeys: Object.keys(result.data.data[0] || {}),
    });

    const imageUrl = result.data.data[0]?.url || result.data.data[0]?.b64_json;
    if (!imageUrl) throw new Error('OpenAI returned no image data (no url or b64_json)');

    // If b64_json, convert directly; if url, fetch it
    if (result.data.data[0]?.b64_json) {
      return Buffer.from(result.data.data[0].b64_json, 'base64');
    }

    // Fetch the image from the URL with retry
    return await retryWithBackoff(
      async () => {
        const response = await fetch(imageUrl);
        if (!response.ok) throw new Error(`Failed to fetch image from URL: ${response.statusText}`);
        return Buffer.from(await response.arrayBuffer());
      },
      RETRY_CONFIG_IMAGE,
    );
  } catch (err) {
    if (err instanceof RetryWithBackoffError) {
      logger.error('Image generation failed after retries', {
        attempts: err.attempts,
        error: err.message,
      });
    }
    // Bubble up the API's own message (quota, model-not-found, key invalid) for the UI.
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`OpenAI image generation failed: ${msg}`);
  }
}

/**
 * Retry wrapper for image generation
 */
async function generateOpenAiWithRetry(
  prompt: string,
  width: number,
  height: number,
): Promise<Buffer> {
  return concurrentLimiter.run('openai', () => generateOpenAi(prompt, width, height));
}

/** Build a default prompt from a sheet row's columns (editable in the UI). */
export function promptFromCells(cells: Record<string, string>): string {
  const lower: Record<string, string> = {};
  for (const [k, v] of Object.entries(cells)) lower[k.toLowerCase().trim()] = v;
  const pick = (...names: string[]) => names.map((n) => lower[n]).find((v) => v && v.trim());

  const headline = pick('headline', 'title', 'concept', 'idea');
  const caption = pick('caption', 'message', 'sub', 'subtitle', 'description', 'details', 'body');
  const cta = pick('cta', 'call to action', 'button');
  const brand = pick('logo', 'brand');

  const parts = ['A polished, professional marketing poster.'];
  if (headline) parts.push(`Headline text reads exactly: "${headline}".`);
  if (caption) parts.push(`Supporting text: "${caption}".`);
  if (cta) parts.push(`Call-to-action button text: "${cta}".`);
  if (brand) parts.push(`Brand name: "${brand}".`);
  parts.push('Modern, bold, high-contrast design with clean legible typography and balanced composition.');
  return parts.join(' ');
}

export function logAiUnavailable() {
  if (!aiConfigured()) logger.warn('AI generation requested but no image key (OPENAI_API_KEY) is configured');
}
