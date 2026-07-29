import type { Request, Response } from 'express';
import { z } from 'zod';
import { posterRepo, posterSetRepo, clientRepo } from '../repositories/index.js';
import { dispatchQueue } from '../lib/queue.js';
import { occurrenceKey, verifyMediaToken } from '../lib/crypto.js';
import { verifyToken } from '../lib/auth.js';
import { buildZip, type ZipEntry } from '../services/zip.service.js';
import * as cache from '../services/cache.service.js';
import * as drive from '../services/drive.service.js';
import { badRequest, notFound, serviceUnavailable } from '../lib/errors.js';
import { withDeadline } from '../lib/timeout.js';

/** RFC 5987-safe Content-Disposition value for an arbitrary file name. The ASCII
 *  fallback strips characters that could break or inject the header; `filename*`
 *  carries the full UTF-8 name. */
function contentDisposition(fileName: string): string {
  const ascii = fileName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\\r\n]/g, '_');
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

/** List poster sets for a client (grouped renders), with optional status filter and pagination. */
export async function listSets(req: Request, res: Response) {
  const status = (req.query.status as string) ?? 'all';
  const page = req.query.page ? parseInt(req.query.page as string, 10) : undefined;
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : undefined;
  if (page || limit) {
    res.json(await posterSetRepo.listByClientPaginated(req.params.id, status, page ?? 1, limit ?? 50));
  } else {
    res.json(await posterSetRepo.listByClient(req.params.id, status));
  }
}

export async function getSet(req: Request, res: Response) {
  const set = await posterSetRepo.byIdForClient(req.params.id, req.params.setId);
  if (!set) throw notFound('Poster set not found');
  res.json(set);
}

async function loadPosterBytes(clientId: string, posterId: string): Promise<{ buffer: Buffer; fileName: string }> {
  const poster = await posterRepo.byIdForClient(clientId, posterId);
  if (!poster) throw notFound('Poster not found');
  let buffer = await cache.get(clientId, poster.id);
  if (!buffer && poster.driveFileId) {
    buffer = await drive.downloadFile(poster.client, poster.driveFileId);
    await cache.put(clientId, poster.id, buffer);
  }
  if (!buffer) throw notFound('Poster bytes unavailable (no cache, no Drive copy)');
  return { buffer, fileName: poster.fileName };
}

/** Stream a single poster as an attachment. */
export async function downloadPoster(req: Request, res: Response) {
  const { buffer, fileName } = await loadPosterBytes(req.params.id, req.params.posterId);
  res.set({ 'Content-Type': 'image/png', 'Content-Disposition': contentDisposition(fileName) });
  res.send(buffer);
}

/** View a poster inline (for img src in the UI). */
export async function viewPoster(req: Request, res: Response) {
  const { buffer } = await loadPosterBytes(req.params.id, req.params.posterId);
  res.set({ 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000' });
  res.send(buffer);
}

export async function serveFile(req: Request, res: Response) {
  const poster = await posterRepo.byId(req.params.posterId);
  if (!poster) throw notFound('Poster not found');
  const { buffer } = await loadPosterBytes(poster.clientId, poster.id);
  res.set({ 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000' });
  res.send(buffer);
}

/** ZIP of every format in a set. */
export async function downloadSet(req: Request, res: Response) {
  const set = await posterSetRepo.byIdForClient(req.params.id, req.params.setId);
  if (!set) throw notFound('Poster set not found');
  const entries: ZipEntry[] = [];
  for (const p of set.posters) {
    try {
      const { buffer, fileName } = await loadPosterBytes(req.params.id, p.id);
      entries.push({ name: fileName, buffer });
    } catch {
      /* skip missing */
    }
  }
  const name = `${set.id}-${new Date().toISOString().slice(0, 10)}.zip`;
  res.set({ 'Content-Type': 'application/zip', 'Content-Disposition': contentDisposition(name) });
  await buildZip(entries, res);
}

const bulkSchema = z.object({ posterIds: z.array(z.string()).optional(), setIds: z.array(z.string()).optional() });

/** Bulk ZIP of arbitrary posters/sets. */
export async function bulkDownload(req: Request, res: Response) {
  const parsed = bulkSchema.safeParse(req.body);
  if (!parsed.success) throw badRequest(parsed.error.message);
  const posterIds = new Set(parsed.data.posterIds ?? []);
  for (const setId of parsed.data.setIds ?? []) {
    const set = await posterSetRepo.byIdForClient(req.params.id, setId);
    set?.posters.forEach((p) => posterIds.add(p.id));
  }
  if (!posterIds.size) throw badRequest('No posters selected');

  const entries: ZipEntry[] = [];
  for (const id of posterIds) {
    try {
      const { buffer, fileName } = await loadPosterBytes(req.params.id, id);
      entries.push({ name: fileName, buffer });
    } catch {
      /* skip */
    }
  }
  res.set({ 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="posters-${posterIds.size}.zip"` });
  await buildZip(entries, res);
}

/** Enqueue a one-off dispatch of a single poster's set, now. */
export async function sendNow(req: Request, res: Response) {
  const poster = await posterRepo.byIdForClient(req.params.id, req.params.posterId);
  if (!poster) throw notFound('Poster not found');
  const ts = Date.now();
  await withDeadline(
    dispatchQueue.add('dispatch', { posterSetId: poster.setId, occurrenceTs: ts }, { jobId: occurrenceKey(poster.setId, ts) }),
    3000,
    () => serviceUnavailable('Job queue unavailable — Redis is not running. Start Redis (or set REDIS_URL) and try again.', 'QUEUE_DOWN'),
  );
  res.status(202).json({ queued: true });
}

/** Enqueue a one-off dispatch of a poster set, now. */
export async function sendSetNow(req: Request, res: Response) {
  const set = await posterSetRepo.byIdForClient(req.params.id, req.params.setId);
  if (!set) throw notFound('Poster set not found');
  const ts = Date.now();
  await withDeadline(
    dispatchQueue.add('dispatch', { posterSetId: set.id, occurrenceTs: ts }, { jobId: occurrenceKey(set.id, ts) }),
    3000,
    () => serviceUnavailable('Job queue unavailable — Redis is not running. Start Redis (or set REDIS_URL) and try again.', 'QUEUE_DOWN'),
  );
  res.status(202).json({ queued: true });
}

const scheduleSchema = z.object({
  scheduledFor: z.string().min(1).optional(),
  frequency: z.enum(['once', 'daily', 'weekly', 'monthly', 'yearly']).optional(),
  recipientGroup: z.string().nullable().optional(),
  caption: z.string().nullable().optional(),
});

/** Adjust a generated set's schedule (the "tweak after generating" path). */
export async function updateSetSchedule(req: Request, res: Response) {
  const set = await posterSetRepo.byIdForClient(req.params.id, req.params.setId);
  if (!set) throw notFound('Poster set not found');
  const p = scheduleSchema.safeParse(req.body);
  if (!p.success) throw badRequest(p.error.issues[0]?.message ?? 'Invalid schedule');

  const data: Record<string, unknown> = {};
  if (p.data.frequency) data.frequency = p.data.frequency;
  if (p.data.recipientGroup !== undefined) data.recipientGroup = p.data.recipientGroup;
  if (p.data.caption !== undefined) data.caption = p.data.caption;
  if (p.data.scheduledFor) {
    const when = new Date(p.data.scheduledFor);
    if (Number.isNaN(when.getTime())) throw badRequest('Invalid scheduledFor date');
    data.scheduledFor = when;
    data.nextFireAt = when; // reschedule from the new anchor
    data.status = 'pending';
  }
  res.json(await posterSetRepo.update(req.params.setId, data));
}

/** Reset a poster set's schedule status back to 'pending' for retry. */
export async function resetSetSchedule(req: Request, res: Response) {
  const set = await posterSetRepo.byIdForClient(req.params.id, req.params.setId);
  if (!set) throw notFound('Poster set not found');
  res.json(await posterSetRepo.update(req.params.setId, { status: 'pending' }));
}

export async function deleteSet(req: Request, res: Response) {
  const set = await posterSetRepo.byIdForClient(req.params.id, req.params.setId);
  if (!set) throw notFound('Poster set not found');
  const client = await clientRepo.byId(req.params.id);
  // remove Drive folder if we know it (best-effort)
  if (client) {
    const folderId = set.posters.find((p) => p.driveFileId)?.driveFileId;
    if (folderId) await drive.deleteFolder(client, folderId).catch(() => {});
  }
  await posterSetRepo.delete(set.id);
  res.json({ deleted: true });
}

function isValidJwt(token?: string): boolean {
  if (!token) return false;
  try { verifyToken(token); return true; } catch { return false; }
}

/** Serve a cached poster by id. Unauthenticated at the route level (Evolution
 *  has no bearer) but gated by either a short-lived HMAC `?t=` token (minted by
 *  `cache.publicCacheUrl`) or a valid session JWT in `?token=` (for UI <img>
 *  tags), so the URL is not an open, enumerable resource. */
export async function serveCache(req: Request, res: Response) {
  const posterId = req.params.posterId.replace(/\.png$/, '');
  const mediaToken = typeof req.query.t === 'string' ? req.query.t : undefined;
  const jwt = typeof req.query.token === 'string' ? req.query.token : undefined;
  // Accept either the short-lived HMAC media token (used by Evolution / public
  // links) or a valid session JWT (used by <img> tags in the UI, which can't
  // send an Authorization header).
  if (!verifyMediaToken(posterId, mediaToken) && !isValidJwt(jwt)) throw notFound('Not found');
  const poster = await posterRepo.byId(posterId);
  if (!poster) throw notFound('Not found');
  let buffer = await cache.get(poster.clientId, posterId);
  if (!buffer && poster.driveFileId) {
    buffer = await drive.downloadFile(poster.client, poster.driveFileId);
    await cache.put(poster.clientId, posterId, buffer);
  }
  if (!buffer) throw notFound('Not found');
  res.set({ 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' });
  res.send(buffer);
}
