import type { DriveAsset } from '@prisma/client';
import { clientRepo, driveAssetRepo } from '../repositories/index.js';
import * as drive from './drive.service.js';
import type { Client } from '@prisma/client';
import { logger } from '../lib/logger.js';

/**
 * Resolve the folder this client's posters live in:
 *  - if `driveFolderId` is set (an existing folder shared with the service
 *    account, or the client's own Drive via OAuth), use it directly;
 *  - otherwise create the standard client/"Posters" structure and persist it.
 */
async function resolveFolder(clientId: string, client: Client): Promise<string> {
  if (client.driveFolderId) return client.driveFolderId;
  const folderId = await drive.ensurePostersFolder(client);
  await clientRepo.update(clientId, { driveFolderId: folderId });
  return folderId;
}

/**
 * Sync the client's Drive "Posters" folder into DriveAsset rows. Idempotent:
 * upserts by Drive file id, and prunes rows whose file was removed in Drive.
 * Persists the resolved folder id back onto the client on first run.
 */
export async function syncAssets(clientId: string): Promise<DriveAsset[]> {
  const client = await clientRepo.byId(clientId);
  if (!client) throw new Error('Client not found');

  const folderId = await resolveFolder(clientId, client);
  const images = await drive.listImages(client, folderId);
  for (const img of images) {
    await driveAssetRepo.upsertByDriveFileId(clientId, img.fileId, {
      fileName: img.fileName,
      mimeType: img.mimeType,
      webViewLink: img.webViewLink,
      webContentLink: img.webContentLink,
      thumbnailLink: img.thumbnailLink,
      sizeBytes: img.sizeBytes,
      source: 'drive',
      driveModifiedAt: img.modifiedTime ? new Date(img.modifiedTime) : null,
    });
    // ensure each discovered file is link-readable so Evolution can fetch it
    await drive.makeAnyoneReader(client, img.fileId);
  }
  await driveAssetRepo.deleteMissing(clientId, images.map((i) => i.fileId));

  logger.info('asset sync complete', { clientId, count: images.length });
  return driveAssetRepo.listByClient(clientId);
}

/** Upload an image from the app into the client's Drive Posters folder. */
export async function uploadAsset(
  clientId: string,
  file: { originalname: string; mimetype: string; buffer: Buffer },
): Promise<DriveAsset> {
  const client = await clientRepo.byId(clientId);
  if (!client) throw new Error('Client not found');

  const folderId = await resolveFolder(clientId, client);
  const img = await drive.uploadImage(client, folderId, file.originalname, file.mimetype, file.buffer);

  return driveAssetRepo.upsertByDriveFileId(clientId, img.fileId, {
    fileName: img.fileName,
    mimeType: img.mimeType,
    webViewLink: img.webViewLink,
    webContentLink: img.webContentLink,
    thumbnailLink: img.thumbnailLink,
    sizeBytes: img.sizeBytes,
    source: 'upload',
    driveModifiedAt: img.modifiedTime ? new Date(img.modifiedTime) : null,
  });
}

/** Delete an asset: trash it in Drive (best-effort) and remove the DB row. */
export async function deleteAsset(clientId: string, assetId: string): Promise<void> {
  const asset = await driveAssetRepo.byId(assetId);
  if (!asset || asset.clientId !== clientId) throw new Error('Asset not found');
  const client = await clientRepo.byId(clientId);
  if (client) {
    try {
      await drive.trashFile(client, asset.driveFileId);
    } catch (err) {
      logger.warn('Drive trash failed', { assetId, err: String(err) });
    }
  }
  await driveAssetRepo.delete(assetId);
}

/** Public media URL Evolution should fetch for an asset. */
export function mediaUrlFor(asset: Pick<DriveAsset, 'webContentLink' | 'driveFileId'>): string {
  return (
    asset.webContentLink ??
    `https://drive.google.com/uc?id=${asset.driveFileId}&export=download`
  );
}
