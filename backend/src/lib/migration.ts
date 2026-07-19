import { prisma } from './prisma.js';
import { logger } from './logger.js';

/**
 * Migration: Create Version 1 for all existing templates.
 * Run once during deployment to backfill template versions.
 * Safe to run multiple times (idempotent).
 */
export async function backfillTemplateVersions(): Promise<{ migrated: number; skipped: number }> {
  let migrated = 0;
  let skipped = 0;

  try {
    const templates = await prisma.posterTemplate.findMany({
      include: { versions: { orderBy: { versionNumber: 'asc' } } },
    });

    for (const template of templates) {
      // Skip if already has versions
      if (template.versions.length > 0) {
        skipped++;
        logger.debug('Template already has versions', { templateId: template.id });
        continue;
      }

      try {
        // Create Version 1 with template's existing data (or defaults)
        const version = await prisma.posterTemplateVersion.create({
          data: {
            templateId: template.id,
            versionNumber: 1,
            description: 'Migrated from pre-versioning schema',
            baseFilePath: null,
            baseWidth: 1080,
            baseHeight: 1080,
            safeZoneJson: { top: 7, right: 7, bottom: 7, left: 7 } as any,
            layersJson: [] as any,
            defaultFormats: [],
            createdBy: 'migration',
          },
        });

        // Set as current version
        await prisma.posterTemplate.update({
          where: { id: template.id },
          data: {
            currentVersion: { connect: { id: version.id } },
          },
        });

        migrated++;
        logger.info('Migrated template to versioning', {
          templateId: template.id,
          versionId: version.id,
        });
      } catch (err) {
        logger.error('Failed to migrate template', {
          templateId: template.id,
          err: String(err),
        });
        throw err;
      }
    }

    logger.info('Template versioning migration complete', { migrated, skipped });
    return { migrated, skipped };
  } catch (err) {
    logger.error('Template migration failed', { err: String(err) });
    throw err;
  }
}
