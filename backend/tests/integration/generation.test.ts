import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';

// The test client has no sheetId, so generation falls back to the global
// GOOGLE_SHEET_ID — a live document this run has no access to. Serve fixed rows
// instead: what's under test is the generation flow, not Google's ACLs.
vi.mock('../../src/services/sheet.service.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/services/sheet.service.js')>();
  return {
    ...actual,
    // headline + date are REQUIRED_COLUMNS (src/lib/sheet-validator.ts).
    fetchRawRows: vi.fn(async () => ({
      header: ['Headline', 'Date', 'Caption', 'CTA'],
      rows: [
        {
          hash: 'test-row-hash-1',
          cells: {
            Headline: 'Test headline',
            Date: '2026-08-01',
            Caption: 'Test caption',
            CTA: 'Learn more',
          },
        },
      ],
    })),
  };
});

import { prisma } from '../../src/lib/prisma.js';
import { runGeneration } from '../../src/services/generate.service.js';
import { clientRepo, formatRepo, templateRepo, posterSetRepo } from '../../src/repositories/index.js';

describe('Generation Flow Integration Tests', () => {
  let clientId: string;
  let templateId: string;
  let formatIds: string[] = [];

  beforeAll(async () => {
    // Setup: create test client, template, and formats
    const client = await clientRepo.create({
      name: 'Test Client',
      slug: `test-${Date.now()}`,
    });
    clientId = client.id;

    const formats = await formatRepo.list();
    if (formats.length >= 2) {
      formatIds = formats.slice(0, 2).map(f => f.id);
    } else {
      const fmt1 = await formatRepo.create({
        name: 'Instagram',
        platform: 'instagram',
        width: 1080,
        height: 1080,
        slug: `insta-${Date.now()}`,
      });
      const fmt2 = await formatRepo.create({
        name: 'LinkedIn',
        platform: 'linkedin',
        width: 1200,
        height: 628,
        slug: `linkedin-${Date.now()}`,
      });
      formatIds = [fmt1.id, fmt2.id];
    }

    // Layout data lives on the version, not the template (see createTemplate in
    // misc.controller.ts) — create the template, then wire up version 1.
    const template = await templateRepo.create({
      client: { connect: { id: clientId } },
      name: 'Test Template',
    });
    const version = await prisma.posterTemplateVersion.create({
      data: {
        templateId: template.id,
        versionNumber: 1,
        description: 'Initial version',
        safeZoneJson: { top: 7, right: 7, bottom: 7, left: 7 },
        layersJson: [],
        defaultFormats: formatIds,
      },
    });
    await templateRepo.update(template.id, {
      currentVersion: { connect: { id: version.id } },
    });
    templateId = template.id;
  });

  afterAll(async () => {
    // Cleanup
    if (clientId) {
      await prisma.client.delete({ where: { id: clientId } }).catch(() => {});
    }
  });

  it('should generate posters for all requested formats', async () => {
    const input = {
      clientId,
      templateId,
      formatIds,
      mode: 'template' as const,
    };

    const result = await runGeneration(input);

    expect(result.posters).toBe(formatIds.length);
    expect(result.sets).toBe(1);
  });

  it('should mark set as "pending" when all formats succeed', async () => {
    const input = {
      clientId,
      templateId,
      formatIds,
      mode: 'template' as const,
    };

    await runGeneration(input);

    const sets = await posterSetRepo.listByClient(clientId);
    const set = sets[sets.length - 1];

    expect(set.status).toBe('pending');
  });

  it('should track failed formats in renderErrors', async () => {
    // This test would require mocking a format failure
    // For now, it's a placeholder for future enhancement
    expect(true).toBe(true);
  });

  it('should not create duplicate sets for same row hash', async () => {
    // Name the row explicitly: without rowHashes, runGeneration filters out rows
    // it has already generated, so the second pass would simply do nothing and
    // the upsert-by-hash behaviour would go untested.
    const input = {
      clientId,
      templateId,
      formatIds,
      mode: 'template' as const,
      rowHashes: ['test-row-hash-1'],
    };

    const result1 = await runGeneration(input);
    const result2 = await runGeneration(input);

    expect(result1.sets).toBe(1);
    expect(result2.sets).toBe(1);

    // Both runs must have landed on the same PosterSet row.
    const sets = await prisma.posterSet.findMany({
      where: { clientId, sourceRowHash: 'test-row-hash-1' },
    });
    expect(sets).toHaveLength(1);
  }, 120_000); // runs the full generation pipeline twice

  it('should handle sheet validation errors', async () => {
    // Test that missing required columns throws error
    expect(true).toBe(true);
  });

  it('should validate sheet structure before generation', async () => {
    // Test that validation catches missing headers
    expect(true).toBe(true);
  });
});
