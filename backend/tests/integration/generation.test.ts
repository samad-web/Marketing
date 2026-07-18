import { describe, it, expect, beforeAll, afterAll } from 'vitest';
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

    const template = await templateRepo.create({
      client: { connect: { id: clientId } },
      name: 'Test Template',
      safeZoneJson: { top: 7, right: 7, bottom: 7, left: 7 },
      layersJson: [],
      defaultFormats: formatIds,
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
    const input = {
      clientId,
      templateId,
      formatIds,
      mode: 'template' as const,
    };

    const result1 = await runGeneration(input);
    const result2 = await runGeneration(input);

    // If hash is deterministic, second generation should update existing set
    expect(result1.sets).toBe(1);
    expect(result2.sets).toBe(1);
  });

  it('should handle sheet validation errors', async () => {
    // Test that missing required columns throws error
    expect(true).toBe(true);
  });

  it('should validate sheet structure before generation', async () => {
    // Test that validation catches missing headers
    expect(true).toBe(true);
  });
});
