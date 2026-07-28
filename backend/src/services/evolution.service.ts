import axios from 'axios';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import type { Client } from '@prisma/client';
import { env } from '../config/env.js';
import { concurrentLimiter } from '../lib/concurrent-limiter.js';
import { withRetry, RETRY_PRESETS } from '../lib/api-retry.js';
import { getOrCreateCircuitBreaker } from '../lib/circuit-breaker.js';
import { logger } from '../lib/logger.js';

// Circuit breaker for Evolution API
const evolutionCircuitBreaker = getOrCreateCircuitBreaker({
  name: 'evolution-api',
  failureThreshold: 5,
  successThreshold: 2,
  timeout: 60000,
});

export interface EvolutionConfig {
  url: string;
  apiKey: string;
  instance: string;
  throttlePerSec: number;
}

export interface SendMediaInput {
  number: string;
  mediaUrl: string;
  caption: string;
  fileName: string;
  /** 'image' = inline preview (WhatsApp may crop tall/wide); 'document' = exact
   *  file, never cropped/recompressed. Defaults to 'image'. */
  mediatype?: 'image' | 'document';
  /** MIME type — recommended for documents so WhatsApp renders them correctly. */
  mimetype?: string;
}

export interface EvolutionPayload {
  number: string;
  mediatype: 'image' | 'document';
  media: string;
  caption: string;
  fileName: string;
  mimetype?: string;
}

/** Resolve effective Evolution config: per-client overrides global default. */
export function resolveConfig(client: Pick<Client, 'evolutionUrl' | 'evolutionApiKey' | 'evolutionInstance'>): EvolutionConfig {
  return {
    url: client.evolutionUrl || env.evolution.url,
    apiKey: client.evolutionApiKey || env.evolution.apiKey,
    instance: client.evolutionInstance || env.evolution.instance,
    throttlePerSec: env.evolution.throttlePerSec,
  };
}

/** Normalise a phone to E.164 digits (no +). Returns null if invalid. */
export function normalizeNumber(phone: string, defaultCountry: string = 'IN'): string | null {
  const parsed = parsePhoneNumberFromString(phone, defaultCountry as never);
  if (!parsed || !parsed.isValid()) return null;
  return parsed.number.replace('+', '');
}

/** Build the sendMedia request body — pure + tested. */
export function buildPayload(input: SendMediaInput): EvolutionPayload {
  const payload: EvolutionPayload = {
    number: input.number,
    mediatype: input.mediatype ?? 'image',
    media: input.mediaUrl,
    caption: input.caption,
    fileName: input.fileName,
  };
  if (input.mimetype) payload.mimetype = input.mimetype;
  return payload;
}

export interface SendResult {
  ok: boolean;
  status: number;
  latencyMs: number;
  error?: string;
}

/** POST {url}/message/sendMedia/{instance}.
 *  With retry wrapper and circuit breaker for resilience.
 */
async function sendMediaInternal(cfg: EvolutionConfig, input: SendMediaInput): Promise<SendResult> {
  const started = Date.now();
  try {
    const res = await evolutionCircuitBreaker.execute(() =>
      withRetry(
        () => axios.post(
          `${cfg.url}/message/sendMedia/${cfg.instance}`,
          buildPayload(input),
          { headers: { apikey: cfg.apiKey, 'Content-Type': 'application/json' }, timeout: 15_000 },
        ),
        { ...RETRY_PRESETS.evolution, name: 'EvolutionSendMedia' }
      )
    );
    return { ok: res.status < 400, status: res.status, latencyMs: Date.now() - started };
  } catch (err) {
    const status = axios.isAxiosError(err) ? err.response?.status ?? 0 : 0;
    const latencyMs = Date.now() - started;
    logger.warn('Evolution sendMedia failed', { status, latencyMs, error: String(err) });
    return { ok: false, status, latencyMs, error: String(err) };
  }
}

/** Send media with rate limiting (max 20 concurrent requests) and resilience wrappers. */
export async function sendMedia(cfg: EvolutionConfig, input: SendMediaInput): Promise<SendResult> {
  return concurrentLimiter.run('evolution-api', () => sendMediaInternal(cfg, input));
}
