import { Readable } from 'node:stream';
import { google } from 'googleapis';
import type { Client } from '@prisma/client';
import { authForClient, serviceAccountAuth } from './google.service.js';
import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';
import { concurrentLimiter } from '../lib/concurrent-limiter.js';
import { withRetry, RETRY_PRESETS } from '../lib/api-retry.js';
import { getOrCreateCircuitBreaker } from '../lib/circuit-breaker.js';

// Circuit breaker for Google Drive API
const driveCircuitBreaker = getOrCreateCircuitBreaker({
  name: 'google-drive',
  failureThreshold: 5,
  successThreshold: 2,
  timeout: 60000,
});

export interface DriveUploadResult {
  fileId: string;
  webViewLink: string;
  webContentLink: string;
}

function driveFor(client: Client) {
  return google.drive({ version: 'v3', auth: authForClient(client) as never });
}

/** Ensure the client's root folder exists under DRIVE_ROOT_FOLDER_ID.
 *  With retry wrapper and circuit breaker for resilience.
 */
export async function ensureClientFolder(client: Client): Promise<string> {
  if (client.driveFolderId) return client.driveFolderId;
  const drive = driveFor(client);

  try {
    const res = await driveCircuitBreaker.execute(() =>
      withRetry(
        () => drive.files.create({
          requestBody: {
            name: client.name,
            mimeType: 'application/vnd.google-apps.folder',
            parents: env.google.driveRootFolderId ? [env.google.driveRootFolderId] : undefined,
          },
          fields: 'id',
        }),
        { ...RETRY_PRESETS.google, name: 'CreateClientFolder' }
      )
    );
    const id = res.data.id!;
    // create the standard sub-structure
    await ensureSubFolder(client, id, 'Templates');
    await ensureSubFolder(client, id, 'Generated');
    return id;
  } catch (err) {
    logger.error('Failed to ensure client folder', { clientId: client.id, error: String(err) });
    throw err;
  }
}

export async function ensureSubFolder(client: Client, parentId: string, name: string): Promise<string> {
  const drive = driveFor(client);
  // escape single quotes so a slug like "ben's-sale" can't break the query
  const safeName = name.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const q = `'${parentId}' in parents and name = '${safeName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;

  try {
    // Check if folder exists with retry and circuit breaker
    const found = await driveCircuitBreaker.execute(() =>
      withRetry(
        () => concurrentLimiter.run('google-drive', () =>
          drive.files.list({ q, fields: 'files(id)' })
        ),
        { ...RETRY_PRESETS.google, name: 'ListSubFolders' }
      )
    );

    if (found.data.files?.length) return found.data.files[0].id!;

    // Create folder with retry and circuit breaker
    const res = await driveCircuitBreaker.execute(() =>
      withRetry(
        () => concurrentLimiter.run('google-drive', () =>
          drive.files.create({
            requestBody: { name, mimeType: 'application/vnd.google-apps.folder', parents: [parentId] },
            fields: 'id',
          })
        ),
        { ...RETRY_PRESETS.google, name: 'CreateSubFolder' }
      )
    );
    return res.data.id!;
  } catch (err) {
    logger.error('Failed to ensure subfolder', { parentId, name, error: String(err) });
    throw err;
  }
}

/** Resolve /Generated/<YYYY>/<MM>/<set-slug>/ nested folder, creating as needed. */
export async function generatedFolderPath(client: Client, year: string, month: string, setSlug: string): Promise<string> {
  const root = await ensureClientFolder(client);
  const gen = await ensureSubFolder(client, root, 'Generated');
  const y = await ensureSubFolder(client, gen, year);
  const m = await ensureSubFolder(client, y, month);
  return ensureSubFolder(client, m, setSlug);
}

/** Upload a PNG and make it link-viewable so Evolution can fetch the media.
 *  With retry wrapper and circuit breaker for resilience.
 */
export async function uploadPng(client: Client, folderId: string, fileName: string, buffer: Buffer): Promise<DriveUploadResult> {
  const drive = driveFor(client);

  try {
    // Upload with retry and circuit breaker
    const res = await driveCircuitBreaker.execute(() =>
      withRetry(
        () => concurrentLimiter.run('google-drive', () =>
          drive.files.create({
            requestBody: { name: fileName, parents: [folderId] },
            media: { mimeType: 'image/png', body: Readable.from(buffer) },
            fields: 'id, webViewLink, webContentLink',
          })
        ),
        { ...RETRY_PRESETS.google, name: 'UploadPng' }
      )
    );
    const fileId = res.data.id!;

    // Share file with retry and circuit breaker
    await driveCircuitBreaker.execute(() =>
      withRetry(
        () => concurrentLimiter.run('google-drive', () =>
          drive.permissions.create({ fileId, requestBody: { role: 'reader', type: 'anyone' } })
        ),
        { ...RETRY_PRESETS.google, name: 'SharePng' }
      )
    );

    return {
      fileId,
      webViewLink: res.data.webViewLink ?? `https://drive.google.com/file/d/${fileId}/view`,
      webContentLink: res.data.webContentLink ?? `https://drive.google.com/uc?id=${fileId}&export=download`,
    };
  } catch (err) {
    logger.error('Failed to upload PNG', { folderId, fileName, error: String(err) });
    throw err;
  }
}

/** Download a file's bytes (used on cache miss).
 *  With retry wrapper and circuit breaker for resilience.
 */
export async function downloadFile(client: Client, fileId: string): Promise<Buffer> {
  const drive = driveFor(client);

  try {
    const res = await driveCircuitBreaker.execute(() =>
      withRetry(
        () => concurrentLimiter.run('google-drive', () =>
          drive.files.get({ fileId, alt: 'media' }, { responseType: 'arraybuffer' })
        ),
        { ...RETRY_PRESETS.google, name: 'DownloadFile' }
      )
    );
    return Buffer.from(res.data as ArrayBuffer);
  } catch (err) {
    logger.error('Failed to download file', { fileId, error: String(err) });
    throw err;
  }
}

/** Remove a set's Drive folder when the poster set is deleted.
 *  With retry wrapper and circuit breaker for resilience.
 */
export async function deleteFolder(client: Client, folderId: string): Promise<void> {
  const drive = driveFor(client);

  try {
    await driveCircuitBreaker.execute(() =>
      withRetry(
        () => concurrentLimiter.run('google-drive', () =>
          drive.files.delete({ fileId: folderId })
        ),
        { ...RETRY_PRESETS.google, name: 'DeleteFolder' }
      )
    );
  } catch (err) {
    logger.error('Failed to delete folder', { folderId, error: String(err) });
    throw err;
  }
}

/** Ensure the client's "Posters" subfolder — where finished images live
 *  (team-uploaded directly, or pushed from the app) for view + send. */
export async function ensurePostersFolder(client: Client): Promise<string> {
  const root = await ensureClientFolder(client);
  return ensureSubFolder(client, root, 'Posters');
}

export interface DriveImage {
  fileId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number | null;
  webViewLink: string | null;
  webContentLink: string | null;
  thumbnailLink: string | null;
  modifiedTime: string | null;
}

/** List image files in a Drive folder (non-recursive).
 *  With retry wrapper and circuit breaker for resilience.
 */
export async function listImages(client: Client, folderId: string): Promise<DriveImage[]> {
  const drive = driveFor(client);
  const out: DriveImage[] = [];
  let pageToken: string | undefined;

  try {
    do {
      const res = await driveCircuitBreaker.execute(() =>
        withRetry(
          () => drive.files.list({
            q: `'${folderId}' in parents and mimeType contains 'image/' and trashed = false`,
            fields: 'nextPageToken, files(id, name, mimeType, size, webViewLink, webContentLink, thumbnailLink, modifiedTime)',
            orderBy: 'modifiedTime desc',
            pageSize: 200,
            pageToken,
          }),
          { ...RETRY_PRESETS.google, name: 'ListImages' }
        )
      );

      for (const f of res.data.files ?? []) {
        out.push({
          fileId: f.id!,
          fileName: f.name ?? 'untitled',
          mimeType: f.mimeType ?? 'image/*',
          sizeBytes: f.size ? Number(f.size) : null,
          webViewLink: f.webViewLink ?? null,
          webContentLink: f.webContentLink ?? null,
          thumbnailLink: f.thumbnailLink ?? null,
          modifiedTime: f.modifiedTime ?? null,
        });
      }
      pageToken = res.data.nextPageToken ?? undefined;
    } while (pageToken);
    return out;
  } catch (err) {
    logger.error('Failed to list images', { folderId, error: String(err) });
    return [];
  }
}

/** Upload an image of any mime type and make it link-viewable.
 *  With retry wrapper and circuit breaker for resilience.
 */
export async function uploadImage(
  client: Client,
  folderId: string,
  fileName: string,
  mimeType: string,
  buffer: Buffer,
): Promise<DriveImage> {
  const drive = driveFor(client);

  try {
    const res = await driveCircuitBreaker.execute(() =>
      withRetry(
        () => drive.files.create({
          requestBody: { name: fileName, parents: [folderId] },
          media: { mimeType, body: Readable.from(buffer) },
          fields: 'id, name, mimeType, size, webViewLink, webContentLink, thumbnailLink, modifiedTime',
        }),
        { ...RETRY_PRESETS.google, name: 'UploadImage' }
      )
    );
    const fileId = res.data.id!;
    await makeAnyoneReader(client, fileId);
    return {
      fileId,
      fileName: res.data.name ?? fileName,
      mimeType: res.data.mimeType ?? mimeType,
      sizeBytes: res.data.size ? Number(res.data.size) : buffer.length,
      webViewLink: res.data.webViewLink ?? `https://drive.google.com/file/d/${fileId}/view`,
      webContentLink: res.data.webContentLink ?? `https://drive.google.com/uc?id=${fileId}&export=download`,
      thumbnailLink: res.data.thumbnailLink ?? null,
      modifiedTime: res.data.modifiedTime ?? null,
    };
  } catch (err) {
    logger.error('Failed to upload image', { folderId, fileName, error: String(err) });
    throw err;
  }
}

/** Grant "anyone with the link" read access (so Evolution can fetch the media).
 *  Best-effort: ignores errors (e.g. already shared, or insufficient scope). */
export async function makeAnyoneReader(client: Client, fileId: string): Promise<void> {
  try {
    const drive = driveFor(client);
    await drive.permissions.create({ fileId, requestBody: { role: 'reader', type: 'anyone' } });
  } catch (err) {
    logger.warn('Drive share failed', { fileId, err: String(err) });
  }
}

/** Move a file to trash (used when deleting an asset from the app).
 *  With retry wrapper and circuit breaker for resilience.
 */
export async function trashFile(client: Client, fileId: string): Promise<void> {
  const drive = driveFor(client);

  try {
    await driveCircuitBreaker.execute(() =>
      withRetry(
        () => drive.files.update({ fileId, requestBody: { trashed: true } }),
        { ...RETRY_PRESETS.google, name: 'TrashFile' }
      )
    );
  } catch (err) {
    logger.error('Failed to trash file', { fileId, error: String(err) });
    throw err;
  }
}

/** Surface Drive storage usage for the client overview (0..1).
 *  With retry wrapper and circuit breaker for resilience.
 */
export async function quotaUsedFraction(): Promise<number> {
  try {
    const drive = google.drive({ version: 'v3', auth: serviceAccountAuth() as never });
    const res = await driveCircuitBreaker.execute(() =>
      withRetry(
        () => drive.about.get({ fields: 'storageQuota' }),
        { ...RETRY_PRESETS.google, name: 'GetQuota' }
      )
    );
    const q = res.data.storageQuota;
    if (!q?.limit || !q.usage) return 0;
    return Number(q.usage) / Number(q.limit);
  } catch (err) {
    logger.warn('Drive quota check failed', { err: String(err) });
    return 0;
  }
}
