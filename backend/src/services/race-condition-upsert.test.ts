/**
 * Issue #6 Fix: Race Condition on PosterSet Upsert
 *
 * Problem: Two workers process the same row hash concurrently:
 * - Worker A: checks if exists (not found) → creates
 * - Worker B: checks if exists (not found) → tries to create
 * - Database constraint violation: "Unique constraint failed"
 *
 * Solution: Replace check-then-act with atomic UPSERT
 * - Use Prisma upsert() which is atomic at database level
 * - Unique constraint on (clientId, sourceRowHash) ensures atomicity
 * - Database handles race condition, not application code
 *
 * Test Strategy:
 * 1. Spawn 10 concurrent workers processing the same row
 * 2. Each worker tries to upsert the same (clientId, sourceRowHash)
 * 3. Verify: exactly 1 PosterSet created, all workers succeed
 * 4. Verify: no constraint violation errors
 * 5. Verify: idempotent behavior (same call produces same result)
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { prisma } from '../lib/prisma.js';
import { posterSetRepo } from '../repositories/index.js';

describe('Issue #6: Race Condition on PosterSet Upsert', () => {
  let testClientId: string;
  let testTemplateId: string;
  let testTemplateVersionId: string;
  const CONCURRENT_WORKERS = 10;
  const TEST_ROW_HASH = 'test-row-hash-race-condition';

  beforeEach(async () => {
    // Create test client
    const client = await prisma.client.create({
      data: {
        name: 'Test Client - Race Condition',
        slug: `test-race-${Date.now()}`,
        active: true,
      },
    });
    testClientId = client.id;

    // Create test template
    const template = await prisma.posterTemplate.create({
      data: {
        client: { connect: { id: client.id } },
        name: 'Test Template - Race',
      },
    });
    testTemplateId = template.id;

    // Create template version
    const version = await prisma.posterTemplateVersion.create({
      data: {
        templateId: template.id,
        versionNumber: 1,
        safeZoneJson: { top: 7, right: 7, bottom: 7, left: 7 },
        layersJson: [],
        defaultFormats: [],
      },
    });
    testTemplateVersionId = version.id;

    // Link current version
    await prisma.posterTemplate.update({
      where: { id: template.id },
      data: { currentVersionId: version.id },
    });
  });

  afterEach(async () => {
    // Cleanup
    await prisma.posterSet.deleteMany({ where: { clientId: testClientId } });
    await prisma.posterTemplate.delete({ where: { id: testTemplateId } }).catch(() => {});
    await prisma.client.delete({ where: { id: testClientId } }).catch(() => {});
  });

  describe('Atomic Upsert with Unique Constraint', () => {
    it('should atomically upsert PosterSet by (clientId, sourceRowHash)', async () => {
      // First upsert — should create
      const set1 = await posterSetRepo.upsertByRowHash(testClientId, TEST_ROW_HASH, {
        client: { connect: { id: testClientId } },
        template: { connect: { id: testTemplateId } },
        templateVersion: { connect: { id: testTemplateVersionId } },
        sourceRowHash: TEST_ROW_HASH,
        caption: 'Initial caption',
        dataJson: { test: true },
        status: 'pending' as const,
      });

      expect(set1).toBeDefined();
      expect(set1.id).toBeDefined();
      expect(set1.sourceRowHash).toBe(TEST_ROW_HASH);
      expect(set1.caption).toBe('Initial caption');

      const setId1 = set1.id;

      // Second upsert with same hash — should update
      const set2 = await posterSetRepo.upsertByRowHash(testClientId, TEST_ROW_HASH, {
        client: { connect: { id: testClientId } },
        template: { connect: { id: testTemplateId } },
        templateVersion: { connect: { id: testTemplateVersionId } },
        sourceRowHash: TEST_ROW_HASH,
        caption: 'Updated caption',
        dataJson: { test: false },
        status: 'pending' as const,
      });

      expect(set2.id).toBe(setId1); // Same ID, not a new one
      expect(set2.caption).toBe('Updated caption');
      expect(set2.dataJson).toEqual({ test: false });

      // Verify only one PosterSet exists with this hash
      const allSets = await prisma.posterSet.findMany({
        where: { clientId: testClientId, sourceRowHash: TEST_ROW_HASH },
      });
      expect(allSets).toHaveLength(1);
      expect(allSets[0].id).toBe(setId1);
    });
  });

  describe('Concurrent Workers (Race Condition Prevention)', () => {
    it('should handle 10 concurrent workers upserting the same row without errors', async () => {
      const concurrentPromises = Array.from({ length: CONCURRENT_WORKERS }, (_, i) =>
        posterSetRepo.upsertByRowHash(testClientId, TEST_ROW_HASH, {
          client: { connect: { id: testClientId } },
          template: { connect: { id: testTemplateId } },
          templateVersion: { connect: { id: testTemplateVersionId } },
          sourceRowHash: TEST_ROW_HASH,
          caption: `Caption from worker ${i}`,
          dataJson: { workerId: i, timestamp: Date.now() },
          status: 'pending' as const,
        }).catch(err => {
          // Should NOT catch any errors
          throw new Error(`Worker ${i} failed: ${err instanceof Error ? err.message : String(err)}`);
        }),
      );

      // Execute all workers concurrently
      const results = await Promise.all(concurrentPromises);

      // Verify all results are valid
      expect(results).toHaveLength(CONCURRENT_WORKERS);
      for (const result of results) {
        expect(result).toBeDefined();
        expect(result.id).toBeDefined();
        expect(result.sourceRowHash).toBe(TEST_ROW_HASH);
      }

      // Verify all workers got the same poster set ID (either creation or update)
      const setIds = results.map(r => r.id);
      const uniqueIds = new Set(setIds);
      expect(uniqueIds.size).toBe(1); // All workers should reference the same set

      // Verify exactly ONE PosterSet was created in database
      const dbCount = await prisma.posterSet.count({
        where: { clientId: testClientId, sourceRowHash: TEST_ROW_HASH },
      });
      expect(dbCount).toBe(1);

      // Verify the database set matches one of the results
      const dbSet = await prisma.posterSet.findUnique({
        where: { clientId_sourceRowHash: { clientId: testClientId, sourceRowHash: TEST_ROW_HASH } },
      });
      expect(dbSet).toBeDefined();
      expect(dbSet!.id).toBe(setIds[0]);
    });

    it('should maintain data consistency under concurrent updates', async () => {
      // Phase 1: Concurrent creation attempts
      const createPromises = Array.from({ length: 5 }, (_, i) =>
        posterSetRepo.upsertByRowHash(testClientId, TEST_ROW_HASH, {
          client: { connect: { id: testClientId } },
          template: { connect: { id: testTemplateId } },
          templateVersion: { connect: { id: testTemplateVersionId } },
          sourceRowHash: TEST_ROW_HASH,
          caption: `Create worker ${i}`,
          dataJson: { phase: 'create', workerId: i },
          status: 'pending' as const,
        }),
      );

      const createResults = await Promise.all(createPromises);
      const createdSetId = createResults[0].id;

      // All should have same ID
      for (const result of createResults) {
        expect(result.id).toBe(createdSetId);
      }

      // Phase 2: Concurrent updates
      const updatePromises = Array.from({ length: 5 }, (_, i) =>
        posterSetRepo.upsertByRowHash(testClientId, TEST_ROW_HASH, {
          client: { connect: { id: testClientId } },
          template: { connect: { id: testTemplateId } },
          templateVersion: { connect: { id: testTemplateVersionId } },
          sourceRowHash: TEST_ROW_HASH,
          caption: `Update worker ${i}`,
          dataJson: { phase: 'update', workerId: i },
          status: 'partial' as const,
        }),
      );

      const updateResults = await Promise.all(updatePromises);

      // All should still have same ID
      for (const result of updateResults) {
        expect(result.id).toBe(createdSetId);
      }

      // Verify still only one set in database
      const count = await prisma.posterSet.count({
        where: { clientId: testClientId, sourceRowHash: TEST_ROW_HASH },
      });
      expect(count).toBe(1);

      // Verify final state
      const finalSet = await prisma.posterSet.findUnique({
        where: { clientId_sourceRowHash: { clientId: testClientId, sourceRowHash: TEST_ROW_HASH } },
      });
      expect(finalSet!.id).toBe(createdSetId);
      expect(finalSet!.status).toBe('partial');
    });
  });

  describe('Idempotency and Determinism', () => {
    it('should produce identical results for identical inputs', async () => {
      const upsertData = {
        client: { connect: { id: testClientId } },
        template: { connect: { id: testTemplateId } },
        templateVersion: { connect: { id: testTemplateVersionId } },
        sourceRowHash: TEST_ROW_HASH,
        caption: 'Deterministic test',
        dataJson: { deterministic: true },
        status: 'pending' as const,
      };

      // Call upsert 5 times with identical data
      const results = await Promise.all([
        posterSetRepo.upsertByRowHash(testClientId, TEST_ROW_HASH, upsertData),
        posterSetRepo.upsertByRowHash(testClientId, TEST_ROW_HASH, upsertData),
        posterSetRepo.upsertByRowHash(testClientId, TEST_ROW_HASH, upsertData),
        posterSetRepo.upsertByRowHash(testClientId, TEST_ROW_HASH, upsertData),
        posterSetRepo.upsertByRowHash(testClientId, TEST_ROW_HASH, upsertData),
      ]);

      // All results should have identical structure
      const firstId = results[0].id;
      for (const result of results) {
        expect(result.id).toBe(firstId);
        expect(result.sourceRowHash).toBe(TEST_ROW_HASH);
        expect(result.caption).toBe('Deterministic test');
      }

      // Single set in database
      const count = await prisma.posterSet.count({
        where: { clientId: testClientId, sourceRowHash: TEST_ROW_HASH },
      });
      expect(count).toBe(1);
    });

    it('should handle rapid sequential calls without errors', async () => {
      let previousId: string | undefined;

      // Execute 20 sequential calls
      for (let i = 0; i < 20; i++) {
        const set = await posterSetRepo.upsertByRowHash(testClientId, TEST_ROW_HASH, {
          client: { connect: { id: testClientId } },
          template: { connect: { id: testTemplateId } },
          templateVersion: { connect: { id: testTemplateVersionId } },
          sourceRowHash: TEST_ROW_HASH,
          caption: `Sequential call ${i}`,
          dataJson: { iteration: i },
          status: 'pending' as const,
        });

        if (previousId) {
          expect(set.id).toBe(previousId); // Same set across all calls
        }
        previousId = set.id;
      }

      // Exactly one set should exist
      const count = await prisma.posterSet.count({
        where: { clientId: testClientId, sourceRowHash: TEST_ROW_HASH },
      });
      expect(count).toBe(1);
    });
  });

  describe('Constraint Enforcement', () => {
    it('should enforce unique constraint on (clientId, sourceRowHash)', async () => {
      const hash1 = 'constraint-test-hash-1';
      const hash2 = 'constraint-test-hash-2';

      // Create first set
      const set1 = await posterSetRepo.upsertByRowHash(testClientId, hash1, {
        client: { connect: { id: testClientId } },
        template: { connect: { id: testTemplateId } },
        templateVersion: { connect: { id: testTemplateVersionId } },
        sourceRowHash: hash1,
        caption: 'Set 1',
        dataJson: { setNumber: 1 },
        status: 'pending' as const,
      });

      // Create second set with different hash
      const set2 = await posterSetRepo.upsertByRowHash(testClientId, hash2, {
        client: { connect: { id: testClientId } },
        template: { connect: { id: testTemplateId } },
        templateVersion: { connect: { id: testTemplateVersionId } },
        sourceRowHash: hash2,
        caption: 'Set 2',
        dataJson: { setNumber: 2 },
        status: 'pending' as const,
      });

      // Sets should be different
      expect(set1.id).not.toBe(set2.id);

      // Both should exist in database
      const allSets = await prisma.posterSet.findMany({
        where: { clientId: testClientId },
      });
      expect(allSets).toHaveLength(2);
    });

    it('should distinguish between different clients with same hash', async () => {
      // Create second test client
      const client2 = await prisma.client.create({
        data: {
          name: 'Test Client 2 - Race Condition',
          slug: `test-race-2-${Date.now()}`,
          active: true,
        },
      });
      const client2Id = client2.id;

      const sharedHash = 'shared-hash-different-clients';

      try {
        // Create set for client 1
        const set1 = await posterSetRepo.upsertByRowHash(testClientId, sharedHash, {
          client: { connect: { id: testClientId } },
          template: { connect: { id: testTemplateId } },
          templateVersion: { connect: { id: testTemplateVersionId } },
          sourceRowHash: sharedHash,
          caption: 'Client 1 Set',
          dataJson: { client: 1 },
          status: 'pending' as const,
        });

        // Create set for client 2 with SAME hash
        const set2 = await posterSetRepo.upsertByRowHash(client2Id, sharedHash, {
          client: { connect: { id: client2Id } },
          template: { connect: { id: testTemplateId } },
          templateVersion: { connect: { id: testTemplateVersionId } },
          sourceRowHash: sharedHash,
          caption: 'Client 2 Set',
          dataJson: { client: 2 },
          status: 'pending' as const,
        });

        // Should be different sets (different clients)
        expect(set1.id).not.toBe(set2.id);

        // Both should exist
        const totalSets = await prisma.posterSet.count({
          where: { sourceRowHash: sharedHash },
        });
        expect(totalSets).toBe(2);
      } finally {
        // Cleanup
        await prisma.client.delete({ where: { id: client2Id } }).catch(() => {});
      }
    });
  });

  describe('Performance under Load', () => {
    it('should handle burst of 50 concurrent upserts efficiently', async () => {
      const startTime = Date.now();
      const concurrentBurst = 50;

      const results = await Promise.all(
        Array.from({ length: concurrentBurst }, (_, i) =>
          posterSetRepo.upsertByRowHash(testClientId, TEST_ROW_HASH, {
            client: { connect: { id: testClientId } },
            template: { connect: { id: testTemplateId } },
            templateVersion: { connect: { id: testTemplateVersionId } },
            sourceRowHash: TEST_ROW_HASH,
            caption: `Burst worker ${i}`,
            dataJson: { burstIndex: i },
            status: 'pending' as const,
          }),
        ),
      );

      const duration = Date.now() - startTime;

      // All should succeed
      expect(results).toHaveLength(concurrentBurst);
      expect(results.every(r => r.id === results[0].id)).toBe(true);

      // Should complete reasonably fast (less than 30 seconds for 50 concurrent)
      expect(duration).toBeLessThan(30000);

      // Single set in database
      const count = await prisma.posterSet.count({
        where: { clientId: testClientId, sourceRowHash: TEST_ROW_HASH },
      });
      expect(count).toBe(1);
    });
  });
});
