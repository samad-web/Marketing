import axios from 'axios';
import sharp from 'sharp';
import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';
import { concurrentLimiter } from '../lib/concurrent-limiter.js';

/** gpt-image-1 only supports these output sizes — pick the closest by orientation. */
function aiSizeFor(width: number, height: number): '1024x1024' | '1536x1024' | '1024x1536' {
  const r = width / height;
  if (r > 1.2) return '1536x1024'; // landscape
  if (r < 0.83) return '1024x1536'; // portrait
  return '1024x1024'; // square-ish
}

/** Delay helper for retry backoff. */
function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/** Check if an error is retryable (transient failures). */
function isRetryableError(err: unknown): boolean {
  if (!axios.isAxiosError(err)) return false;
  const status = err.response?.status;
  // Retry on rate limit (429) and server errors (5xx), NOT on auth/bad request errors
  return status === 429 || (status !== undefined && status >= 500) || err.code === 'ECONNREFUSED' || err.code === 'ETIMEDOUT' || err.code === 'ENOTFOUND';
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

async function editOpenAi(prompt: string, refs: RefImage[], width: number, height: number): Promise<Buffer> {
  try {
    const form = new FormData();
    form.append('model', env.openai.imageModel);
    form.append('prompt', prompt);
    form.append('size', aiSizeFor(width, height));
    form.append('quality', env.openai.imageQuality);
    form.append('n', '1');
    // gpt-image-1 accepts multiple reference images under the `image[]` field.
    for (const r of refs) {
      form.append('image[]', new Blob([r.buffer], { type: r.mimeType || 'image/png' }), r.fileName);
    }
    const res = await axios.post('https://api.openai.com/v1/images/edits', form, {
      headers: { Authorization: `Bearer ${env.openai.apiKey}` },
      timeout: 180_000,
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
    });
    const b64 = res.data?.data?.[0]?.b64_json as string | undefined;
    if (!b64) throw new Error('OpenAI returned no image data');
    return Buffer.from(b64, 'base64');
  } catch (err) {
    if (axios.isAxiosError(err)) {
      const msg = (err.response?.data as { error?: { message?: string } })?.error?.message;
      throw new Error(`OpenAI image edit failed: ${msg ?? err.message}`);
    }
    throw err;
  }
}

/** Exponential backoff retry wrapper for OpenAI image edit (image-to-image). */
async function editOpenAiWithRetry(
  prompt: string,
  refs: RefImage[],
  width: number,
  height: number,
  maxAttempts = 3,
  initialDelayMs = 1000,
  maxDelayMs = 30000,
): Promise<Buffer> {
  let lastErr: Error | undefined;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      // Acquire concurrent permit before calling OpenAI API
      return await concurrentLimiter.run('openai', () => editOpenAi(prompt, refs, width, height));
    } catch (err) {
      lastErr = err as Error;

      const isRetryable = isRetryableError(err);
      const isLastAttempt = attempt === maxAttempts - 1;

      if (!isRetryable || isLastAttempt) {
        logger.error('OpenAI edit failed (non-retryable or final attempt)', {
          attempt: attempt + 1,
          maxAttempts,
          promptLength: prompt.length,
          refCount: refs.length,
          error: lastErr.message,
        });
        throw err;
      }

      // Exponential backoff with jitter
      const baseDelay = initialDelayMs * Math.pow(2, attempt);
      const jitter = Math.random() * 1000;
      const delayMs = Math.min(baseDelay + jitter, maxDelayMs);

      logger.info('OpenAI edit retrying', {
        attempt: attempt + 1,
        maxAttempts,
        delayMs: Math.round(delayMs),
        error: lastErr.message,
      });

      await delay(delayMs);
    }
  }

  throw lastErr || new Error('OpenAI edit failed');
}

/* ----------------------------- OpenAI ----------------------------- */
async function generateOpenAi(prompt: string, width: number, height: number): Promise<Buffer> {
  try {
    const res = await axios.post(
      'https://api.openai.com/v1/images/generations',
      { model: env.openai.imageModel, prompt, size: aiSizeFor(width, height), quality: env.openai.imageQuality, n: 1 },
      { headers: { Authorization: `Bearer ${env.openai.apiKey}`, 'Content-Type': 'application/json' }, timeout: 120_000 },
    );
    const b64 = res.data?.data?.[0]?.b64_json as string | undefined;
    if (!b64) throw new Error('OpenAI returned no image data');
    return Buffer.from(b64, 'base64');
  } catch (err) {
    // Bubble up the API's own message (quota, model-not-found, key invalid) for the UI.
    if (axios.isAxiosError(err)) {
      const msg = (err.response?.data as { error?: { message?: string } })?.error?.message;
      throw new Error(`OpenAI image generation failed: ${msg ?? err.message}`);
    }
    throw err;
  }
}

/** Exponential backoff retry wrapper for OpenAI image generation. */
async function generateOpenAiWithRetry(
  prompt: string,
  width: number,
  height: number,
  maxAttempts = 3,
  initialDelayMs = 1000,
  maxDelayMs = 30000,
): Promise<Buffer> {
  let lastErr: Error | undefined;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      // Acquire concurrent permit before calling OpenAI API
      return await concurrentLimiter.run('openai', () => generateOpenAi(prompt, width, height));
    } catch (err) {
      lastErr = err as Error;

      const isRetryable = isRetryableError(err);
      const isLastAttempt = attempt === maxAttempts - 1;

      if (!isRetryable || isLastAttempt) {
        logger.error('OpenAI generation failed (non-retryable or final attempt)', {
          attempt: attempt + 1,
          maxAttempts,
          promptLength: prompt.length,
          error: lastErr.message,
        });
        throw err;
      }

      // Exponential backoff with jitter
      const baseDelay = initialDelayMs * Math.pow(2, attempt);
      const jitter = Math.random() * 1000;
      const delayMs = Math.min(baseDelay + jitter, maxDelayMs);

      logger.info('OpenAI generation retrying', {
        attempt: attempt + 1,
        maxAttempts,
        delayMs: Math.round(delayMs),
        error: lastErr.message,
      });

      await delay(delayMs);
    }
  }

  throw lastErr || new Error('OpenAI generation failed');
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
