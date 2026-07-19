import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';
import type { SafeZone } from '@poster/shared';

export interface CreateVersionInput {
  templateId: string;
  description?: string;
  createdBy?: string;
  reason?: string;
}

/**
 * Create a new immutable version of a template.
 * Called when a template is edited.
 * Previous versions are never modified.
 */
export async function createVersion(input: CreateVersionInput): Promise<string> {
  const template = await prisma.posterTemplate.findUnique({
    where: { id: input.templateId },
    include: { currentVersion: true },
  });

  if (!template) {
    throw new Error(`Template ${input.templateId} not found`);
  }

  const previousVersionNumber = template.currentVersion?.versionNumber ?? 0;
  const newVersionNumber = previousVersionNumber + 1;

  try {
    // Create new immutable version
    const version = await prisma.posterTemplateVersion.create({
      data: {
        templateId: input.templateId,
        versionNumber: newVersionNumber,
        description: input.description,
        baseFilePath: template.currentVersion?.baseFilePath || null,
        baseWidth: template.currentVersion?.baseWidth || 1080,
        baseHeight: template.currentVersion?.baseHeight || 1080,
        safeZoneJson: template.currentVersion?.safeZoneJson || {
          top: 7, right: 7, bottom: 7, left: 7,
        },
        layersJson: template.currentVersion?.layersJson || [],
        defaultFormats: template.currentVersion?.defaultFormats || [],
        createdBy: input.createdBy || null,
      },
    });

    // Update template.currentVersionId
    await prisma.posterTemplate.update({
      where: { id: input.templateId },
      data: {
        currentVersion: { connect: { id: version.id } },
        updatedAt: new Date(),
      },
    });

    // Log audit event
    await prisma.templateVersionAudit.create({
      data: {
        templateId: input.templateId,
        previousVersion: previousVersionNumber || null,
        newVersion: newVersionNumber,
        reason: input.reason,
        userId: input.createdBy,
      },
    });

    logger.info('Template version created', {
      templateId: input.templateId,
      versionNumber: newVersionNumber,
      createdBy: input.createdBy,
    });

    return version.id;
  } catch (err) {
    logger.error('Failed to create template version', {
      templateId: input.templateId,
      err: String(err),
    });
    throw err;
  }
}

/**
 * Get the current active version of a template.
 */
export async function getCurrentVersion(templateId: string) {
  const template = await prisma.posterTemplate.findUnique({
    where: { id: templateId },
    include: { currentVersion: true },
  });

  if (!template) {
    throw new Error(`Template ${templateId} not found`);
  }

  if (!template.currentVersion) {
    throw new Error(`Template ${templateId} has no versions`);
  }

  return template.currentVersion;
}

/**
 * Get a specific version by ID.
 */
export async function getVersion(versionId: string) {
  const version = await prisma.posterTemplateVersion.findUnique({
    where: { id: versionId },
  });

  if (!version) {
    throw new Error(`Version ${versionId} not found`);
  }

  return version;
}

/**
 * Get a version by template ID and version number.
 */
export async function getVersionByNumber(templateId: string, versionNumber: number) {
  const version = await prisma.posterTemplateVersion.findFirst({
    where: { templateId, versionNumber },
  });

  if (!version) {
    throw new Error(`Version ${versionNumber} not found for template ${templateId}`);
  }

  return version;
}

/**
 * List all versions of a template, ordered by version number descending.
 */
export async function listVersions(templateId: string, take = 50) {
  const versions = await prisma.posterTemplateVersion.findMany({
    where: { templateId },
    orderBy: { versionNumber: 'desc' },
    take,
  });

  return versions;
}

/**
 * Get the latest version number for a template.
 */
export async function latestVersionNumber(templateId: string): Promise<number> {
  const latest = await prisma.posterTemplateVersion.findFirst({
    where: { templateId },
    orderBy: { versionNumber: 'desc' },
    select: { versionNumber: true },
  });

  return latest?.versionNumber ?? 0;
}

/**
 * Restore (clone) an old version as a NEW latest version.
 * Does NOT overwrite history.
 * Example: V1 → V2 → restore V1 → creates V3 (copy of V1)
 */
export async function restoreVersion(
  templateId: string,
  versionNumber: number,
  createdBy?: string,
  reason?: string
): Promise<string> {
  const oldVersion = await getVersionByNumber(templateId, versionNumber);
  const template = await prisma.posterTemplate.findUnique({
    where: { id: templateId },
  });

  if (!template) {
    throw new Error(`Template ${templateId} not found`);
  }

  const latestNumber = await latestVersionNumber(templateId);
  const newVersionNumber = latestNumber + 1;

  try {
    // Clone old version as new version
    const newVersion = await prisma.posterTemplateVersion.create({
      data: {
        templateId,
        versionNumber: newVersionNumber,
        description: `Restored from version ${versionNumber}`,
        baseFilePath: oldVersion.baseFilePath,
        baseWidth: oldVersion.baseWidth,
        baseHeight: oldVersion.baseHeight,
        safeZoneJson: oldVersion.safeZoneJson as any,
        layersJson: oldVersion.layersJson as any,
        defaultFormats: oldVersion.defaultFormats,
        createdBy: createdBy || null,
      },
    });

    // Update template.currentVersionId to new version
    await prisma.posterTemplate.update({
      where: { id: templateId },
      data: {
        currentVersion: { connect: { id: newVersion.id } },
        updatedAt: new Date(),
      },
    });

    // Log audit event
    await prisma.templateVersionAudit.create({
      data: {
        templateId,
        previousVersion: latestNumber || null,
        newVersion: newVersionNumber,
        reason: reason || `Restored from version ${versionNumber}`,
        userId: createdBy,
      },
    });

    logger.info('Template version restored', {
      templateId,
      restoredFromVersion: versionNumber,
      newVersionNumber,
      createdBy,
    });

    return newVersion.id;
  } catch (err) {
    logger.error('Failed to restore template version', {
      templateId,
      versionNumber,
      err: String(err),
    });
    throw err;
  }
}

/**
 * Update template fields (name, description) but NOT version data.
 * This modifies the Template record itself, not the version.
 */
export async function updateTemplate(
  templateId: string,
  data: {
    name?: string;
    description?: string;
  }
) {
  try {
    const updated = await prisma.posterTemplate.update({
      where: { id: templateId },
      data: {
        ...(data.name && { name: data.name }),
        updatedAt: new Date(),
      },
      include: { currentVersion: true },
    });

    logger.info('Template updated', { templateId, fields: Object.keys(data) });
    return updated;
  } catch (err) {
    logger.error('Failed to update template', { templateId, err: String(err) });
    throw err;
  }
}
