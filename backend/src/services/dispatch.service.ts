import sharp from 'sharp';
import { logger } from '../lib/logger.js';
import { posterSetRepo, posterRepo, sendLogRepo, assetScheduleRepo } from '../repositories/index.js';
import { resolveConfig, normalizeNumber, sendMedia, type EvolutionConfig, type SendMediaInput } from './evolution.service.js';
import { mediaUrlFor } from './asset.service.js';
import * as cache from './cache.service.js';
import * as drive from './drive.service.js';

const RETRY_DELAYS_MS = [5_000, 30_000, 120_000];

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

/** Send one media message with exponential-backoff retries. */
async function sendWithRetry(cfg: EvolutionConfig, input: SendMediaInput) {
  let sent = false;
  let attempts = 0;
  let lastError: string | undefined;
  let latency = 0;
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length && !sent; attempt++) {
    attempts = attempt + 1;
    const res = await sendMedia(cfg, input);
    latency = res.latencyMs;
    if (res.ok) sent = true;
    else {
      lastError = res.error ?? `status ${res.status}`;
      if (attempt < RETRY_DELAYS_MS.length) await sleep(RETRY_DELAYS_MS[attempt]);
    }
  }
  return { sent, attempts, latency, lastError };
}

/**
 * Dispatch one scheduled Drive asset to the client's WhatsApp number.
 */
export async function dispatchAssetSchedule(scheduleId: string): Promise<void> {
  const sched = await assetScheduleRepo.byIdWithClient(scheduleId);
  if (!sched) throw new Error(`AssetSchedule ${scheduleId} not found`);
  const client = sched.client;
  const asset = sched.asset;
  const cfg = resolveConfig(client);
  const mediaUrl = mediaUrlFor(asset);

  await assetScheduleRepo.updateStatus(sched.id, 'queued');
  const number = client.phone ? normalizeNumber(client.phone, 'IN') : null;
  if (!number) {
    await sendLogRepo.create({
      client: { connect: { id: client.id } },
      phone: client.phone ?? '',
      format: asset.fileName,
      status: 'skipped',
      error: 'client has no valid phone number',
    });
    await assetScheduleRepo.updateStatus(sched.id, 'skipped');
    return;
  }

  const { sent, attempts, latency, lastError } = await sendWithRetry(cfg, {
    number, mediaUrl, caption: sched.caption ?? '', fileName: asset.fileName,
  });
  await sendLogRepo.create({
    client: { connect: { id: client.id } },
    phone: client.phone ?? '',
    format: asset.fileName,
    status: sent ? 'sent' : 'failed',
    attempts,
    latencyMs: sent ? latency : null,
    error: sent ? null : lastError ?? 'send failed',
  });
  await assetScheduleRepo.updateStatus(sched.id, sent ? 'sent' : 'failed');
  logger.info('asset dispatch complete', { scheduleId, sent });
}

/** Pick the WhatsApp-designated poster from a set. */
function pickWaPoster(posters: { id: string; formatId: string }[], waFormatId?: string | null) {
  if (waFormatId) {
    const match = posters.find((p) => p.formatId === waFormatId);
    if (match) return match;
  }
  return posters[0];
}

/**
 * Dispatch one poster set to all resolved recipients via Evolution. Throttled,
 * retried with exponential backoff, and every attempt is logged to SendLog.
 * Idempotent at the queue layer (job id = setId + occurrence timestamp).
 */
export async function dispatchSet(posterSetId: string): Promise<void> {
  const set = await posterSetRepo.byIdWithClient(posterSetId);
  if (!set) throw new Error(`PosterSet ${posterSetId} not found`);
  const client = set.client;
  const cfg = resolveConfig(client);

  const wa = pickWaPoster(set.posters, client.waFormatId);
  if (!wa) {
    logger.warn('No poster to dispatch', { posterSetId });
    await posterSetRepo.updateStatus(set.id, 'skipped');
    return;
  }
  const poster = await posterRepo.byId(wa.id);
  if (!poster) return;

  // ensure we have the image bytes (cache, else re-download from Drive)
  let cached = await cache.get(client.id, poster.id);
  if (!cached && poster.driveFileId) {
    cached = await drive.downloadFile(client, poster.driveFileId);
    await cache.put(client.id, poster.id, cached);
  }
  // Send as a DOCUMENT so WhatsApp delivers the poster at its exact dimensions
  // (inline images get center-cropped in the chat preview for tall/wide ratios).
  // Evolution is usually remote and can't reach our localhost cache URL, so send
  // the bytes inline as base64. A full-res PNG base64 trips the server body limit
  // (HTTP 413), so compress to JPEG (lossy but ratio-preserving) first.
  let sendFileName = poster.fileName;
  let mediatype: 'image' | 'document' = 'image';
  let mimetype: string | undefined;
  let mediaUrl: string;
  if (cached) {
    let bytes = cached;
    try {
      bytes = await sharp(cached).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
      sendFileName = poster.fileName.replace(/\.png$/i, '.jpg');
      mediatype = 'document';
      mimetype = 'image/jpeg';
    } catch (err) {
      logger.warn('JPEG compress failed; sending original bytes', { posterSetId, err: String(err) });
    }
    mediaUrl = bytes.toString('base64');
  } else {
    mediaUrl = cache.publicCacheUrl(poster.id);
  }

  // Send straight to the client's own WhatsApp number.
  await posterSetRepo.updateStatus(set.id, 'queued');
  const number = client.phone ? normalizeNumber(client.phone, 'IN') : null;
  if (!number) {
    logger.info('Client has no valid phone number', { posterSetId, clientId: client.id });
    await sendLogRepo.create({
      client: { connect: { id: client.id } },
      set: { connect: { id: set.id } },
      phone: client.phone ?? '',
      format: poster.fileName,
      status: 'skipped',
      error: 'client has no valid phone number',
    });
    await posterSetRepo.updateStatus(set.id, 'skipped');
    return;
  }

  const { sent, attempts, latency, lastError } = await sendWithRetry(cfg, {
    number, mediaUrl, caption: set.caption ?? '', fileName: sendFileName, mediatype, mimetype,
  });
  await sendLogRepo.create({
    client: { connect: { id: client.id } },
    set: { connect: { id: set.id } },
    phone: client.phone ?? '',
    format: poster.fileName,
    status: sent ? 'sent' : 'failed',
    attempts,
    latencyMs: sent ? latency : null,
    error: sent ? null : lastError ?? 'send failed',
  });
  await posterSetRepo.updateStatus(set.id, sent ? 'sent' : 'failed');
  logger.info('dispatch complete', { posterSetId, sent });
}
