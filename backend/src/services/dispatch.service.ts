import sharp from 'sharp';
import { logger } from '../lib/logger.js';
import { posterSetRepo, posterRepo, sendLogRepo, assetScheduleRepo } from '../repositories/index.js';
import { resolveConfig, normalizeNumber, sendMedia, type EvolutionConfig, type SendMediaInput } from './evolution.service.js';
import { mediaUrlFor } from './asset.service.js';
import * as cache from './cache.service.js';
import * as drive from './drive.service.js';
import { isDuplicate, markProcessed, removeKey, buildDispatchIdempotencyKey } from '../lib/idempotency-store.js';
import { logAuditEvent } from './audit.service.js';

// Task 5: Enhanced dispatch retries (3 attempts with exponential backoff)
const RETRY_DELAYS_MS = [5_000, 15_000, 30_000]; // 3 retry attempts at 5s, 15s, 30s intervals

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

/** Send one media message with exponential-backoff retries (up to 3 attempts).
 *  Task 5: Enhanced dispatch reliability with proper logging and timeout handling.
 */
async function sendWithRetry(cfg: EvolutionConfig, input: SendMediaInput) {
  let sent = false;
  let attempts = 0;
  let lastError: string | undefined;
  let latency = 0;

  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length && !sent; attempt++) {
    attempts = attempt + 1;
    try {
      const res = await sendMedia(cfg, input);
      latency = res.latencyMs;

      if (res.ok) {
        logger.info('Send succeeded', { number: input.number, attempt: attempts, latency });
        sent = true;
      } else {
        lastError = res.error ?? `status ${res.status}`;
        logger.warn(`Send failed (attempt ${attempts}/${RETRY_DELAYS_MS.length + 1})`, {
          number: input.number,
          status: res.status,
          latency,
          error: lastError,
        });

        // Retry if not last attempt
        if (attempt < RETRY_DELAYS_MS.length) {
          const delayMs = RETRY_DELAYS_MS[attempt];
          logger.info(`Retrying after ${delayMs}ms`, { number: input.number, nextAttempt: attempts + 1 });
          await sleep(delayMs);
        }
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      logger.error(`Send threw error (attempt ${attempts})`, { number: input.number, error: lastError });

      // Retry on unexpected errors
      if (attempt < RETRY_DELAYS_MS.length) {
        const delayMs = RETRY_DELAYS_MS[attempt];
        await sleep(delayMs);
      }
    }
  }

  return { sent, attempts, latency, lastError };
}

/**
 * Dispatch one scheduled Drive asset to the client's WhatsApp number.
 * Idempotent: skips if already sent in this occurrence.
 */
export async function dispatchAssetSchedule(scheduleId: string, occurrenceTs: number): Promise<void> {
  const sched = await assetScheduleRepo.byIdWithClient(scheduleId);
  if (!sched) throw new Error(`AssetSchedule ${scheduleId} not found`);
  const client = sched.client;
  const asset = sched.asset;
  const cfg = resolveConfig(client);
  const mediaUrl = mediaUrlFor(asset);

  // Idempotency check: asset + client + occurrence
  const idempotencyKey = buildDispatchIdempotencyKey(asset.id, client.id, occurrenceTs);
  if (await isDuplicate(idempotencyKey)) {
    logger.info('Duplicate send skipped (asset already sent in this occurrence)', { scheduleId, assetId: asset.id });
    return;
  }

  await assetScheduleRepo.updateStatus(sched.id, 'queued');
  const number = client.phone ? normalizeNumber(client.phone, 'IN') : null;
  if (!number) {
    await sendLogRepo.create({
      client: { connect: { id: client.id } },
      phone: client.phone ?? '',
      format: asset.fileName,
      status: 'failed' as const,
      error: 'client has no valid phone number',
    });
    await assetScheduleRepo.updateStatus(sched.id, 'skipped');
    logger.info('Asset send skipped (no valid phone)', { scheduleId });
    return;
  }

  const { sent, attempts, latency, lastError } = await sendWithRetry(cfg, {
    number, mediaUrl, caption: sched.caption ?? '', fileName: asset.fileName,
  });

  if (sent) {
    // Mark as processed on success
    await markProcessed(idempotencyKey, JSON.stringify({ sentAt: new Date().toISOString(), attempts }));
    logger.info('Asset dispatch complete (sent)', { scheduleId, attempts });
  } else {
    // Remove key on failure to allow retry
    await removeKey(idempotencyKey);
    logger.warn('Asset dispatch failed (key cleared for retry)', { scheduleId, error: lastError });
  }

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
 * Idempotent: skips if already sent in this occurrence.
 */
export async function dispatchSet(posterSetId: string, occurrenceTs: number): Promise<void> {
  logger.info('[DISPATCH] dispatchSet started', { posterSetId });
  const set = await posterSetRepo.byIdWithClient(posterSetId);
  if (!set) throw new Error(`PosterSet ${posterSetId} not found`);

  logger.info('[DISPATCH] PosterSet loaded', { posterSetId, posterCount: set.posters?.length ?? 0, clientId: set.client.id });

  const client = set.client;
  const cfg = resolveConfig(client);

  const wa = pickWaPoster(set.posters, client.waFormatId);
  logger.info('[DISPATCH] WhatsApp poster selected', { posterSetId, posterId: wa?.id, waFormatId: client.waFormatId, posterCount: set.posters.length });

  if (!wa) {
    logger.warn('No poster to dispatch', { posterSetId });
    await posterSetRepo.updateStatus(set.id, 'skipped');
    return;
  }
  const poster = await posterRepo.byId(wa.id);
  logger.info('[DISPATCH] Poster loaded from DB', { posterSetId, posterId: poster?.id, found: !!poster });
  if (!poster) return;

  // Idempotency check: poster + client + occurrence
  const idempotencyKey = buildDispatchIdempotencyKey(poster.id, client.id, occurrenceTs);
  if (await isDuplicate(idempotencyKey)) {
    logger.info('Duplicate send skipped (poster already sent in this occurrence)', { posterSetId, posterId: poster.id });
    await logAuditEvent({
      clientId: client.id,
      eventType: 'DISPATCH_SKIPPED',
      action: 'skip',
      description: 'Duplicate dispatch skipped (already sent in this occurrence)',
      entityType: 'posterSet',
      entityId: set.id,
      relatedEntityId: poster.id,
      severity: 'info',
    }).catch(() => {});
    return;
  }

  // Determine backup location and fetch image bytes accordingly
  // CRITICAL: Only fetch from Drive if backupLocation === 'drive'
  // This prevents 404 errors when Drive upload failed but driveFileId was recorded
  logger.info('[DISPATCH] Checking backup location', {
    posterSetId,
    posterId: poster.id,
    backupLocation: poster.backupLocation,
    backupReason: poster.backupReason,
    hasDriveFileId: !!poster.driveFileId,
  });

  let cached = await cache.get(client.id, poster.id);

  // Only attempt Drive download if:
  // 1. Cache is empty
  // 2. backupLocation explicitly says 'drive' (not 'cache_only' or 'failed')
  // 3. driveFileId is present
  if (!cached && poster.backupLocation === 'drive' && poster.driveFileId) {
    logger.info('[DISPATCH] Attempting to fetch poster from Drive', {
      posterSetId,
      posterId: poster.id,
      driveFileId: poster.driveFileId,
    });
    try {
      cached = await drive.downloadFile(client, poster.driveFileId);
      await cache.put(client.id, poster.id, cached);
      logger.info('[DISPATCH] Successfully fetched and cached poster from Drive', {
        posterSetId,
        posterId: poster.id,
      });
    } catch (driveErr) {
      logger.error('[DISPATCH] Failed to fetch poster from Drive (will use cache fallback)', {
        posterSetId,
        posterId: poster.id,
        driveFileId: poster.driveFileId,
        error: driveErr instanceof Error ? driveErr.message : String(driveErr),
        backupLocation: poster.backupLocation,
      });
      // Don't throw - cache may still be available or we'll handle gracefully below
    }
  } else if (!cached && poster.backupLocation !== 'drive') {
    logger.warn('[DISPATCH] Poster backup is not on Drive, cannot fetch', {
      posterSetId,
      posterId: poster.id,
      backupLocation: poster.backupLocation,
      backupReason: poster.backupReason,
      cacheAvailable: false,
    });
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
    // Fallback: use public cache URL (may fail if cache is also down)
    logger.warn('[DISPATCH] No cached poster found, using public cache URL', {
      posterSetId,
      posterId: poster.id,
      backupLocation: poster.backupLocation,
    });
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
      status: 'failed' as const,
      error: 'client has no valid phone number',
    });
    await posterSetRepo.updateStatus(set.id, 'skipped');
    await logAuditEvent({
      clientId: client.id,
      eventType: 'DISPATCH_SKIPPED',
      action: 'skip',
      description: 'Dispatch skipped: client has no valid phone number',
      entityType: 'posterSet',
      entityId: set.id,
      relatedEntityId: poster.id,
      severity: 'warning',
    }).catch(() => {});
    logger.info('Poster send skipped (no valid phone)', { posterSetId });
    return;
  }

  const { sent, attempts, latency, lastError } = await sendWithRetry(cfg, {
    number, mediaUrl, caption: set.caption ?? '', fileName: sendFileName, mediatype, mimetype,
  });

  if (sent) {
    // Mark as processed on success
    await markProcessed(idempotencyKey, JSON.stringify({ sentAt: new Date().toISOString(), attempts }));
    logger.info('Poster dispatch complete (sent)', { posterSetId, posterId: poster.id, attempts });
    await logAuditEvent({
      clientId: client.id,
      eventType: 'DISPATCH_SENT',
      action: 'send',
      description: `Poster sent to ${number} (${attempts} attempt${attempts > 1 ? 's' : ''}, ${latency}ms)`,
      entityType: 'posterSet',
      entityId: set.id,
      relatedEntityId: poster.id,
      severity: 'info',
      success: true,
      details: { attempts, latencyMs: latency, number },
    }).catch(() => {});
  } else {
    // Remove key on failure to allow retry
    await removeKey(idempotencyKey);
    logger.warn('Poster dispatch failed (key cleared for retry)', { posterSetId, posterId: poster.id, error: lastError });
    await logAuditEvent({
      clientId: client.id,
      eventType: 'DISPATCH_FAILED',
      action: 'send',
      description: `Poster send failed after ${attempts} attempt${attempts > 1 ? 's' : ''}`,
      entityType: 'posterSet',
      entityId: set.id,
      relatedEntityId: poster.id,
      severity: 'error',
      success: false,
      errorMessage: lastError,
      details: { attempts, number },
    }).catch(() => {});
  }

  await sendLogRepo.create({
    client: { connect: { id: client.id } },
    set: { connect: { id: set.id } },
    phone: client.phone ?? '',
    format: poster.fileName,
    status: (sent ? 'sent' : 'failed') as 'sent' | 'failed',
    attempts,
    latencyMs: sent ? latency : null,
    error: sent ? null : lastError ?? 'send failed',
  });
  await posterSetRepo.updateStatus(set.id, sent ? 'sent' : 'failed');
}
