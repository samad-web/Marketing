import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { encodeCursor, decodeCursor } from '../src/middleware/pagination.js';
import {
  clientRepo, formatRepo, templateRepo, recipientRepo, posterRepo,
  driveAssetRepo, inspirationCategoryRepo, inspirationRepo, userRepo,
  assetScheduleRepo,
} from '../src/repositories/index.js';
import { prisma } from '../src/lib/prisma.js';

describe('Pagination', () => {
  describe('Cursor encoding/decoding', () => {
    it('should encode and decode cursors', () => {
      const testId = 'test-id-123';
      const encoded = encodeCursor(testId);
      const decoded = decodeCursor(encoded);
      expect(decoded).toBe(testId);
    });

    it('should handle special characters in cursors', () => {
      const testId = 'id:with:colons:and_underscores';
      const encoded = encodeCursor(testId);
      const decoded = decodeCursor(encoded);
      expect(decoded).toBe(testId);
    });

    it('should throw on invalid base64 cursor', () => {
      expect(() => decodeCursor('invalid!!base64')).toThrow();
    });
  });

  describe('Repository cursor pagination', () => {
    let testClient: any;

    // Recreated per test: afterEach deletes it (cascading to the rows each test
    // makes), so a single beforeAll would leave later tests with a dangling FK.
    beforeEach(async () => {
      testClient = await prisma.client.create({
        data: {
          name: 'Pagination Test Client',
          slug: `test-client-${Date.now()}`,
        },
        include: { inspirationCategories: { select: { id: true, name: true, slug: true } } },
      });
    });

    afterEach(async () => {
      // Cleanup created records
      await prisma.client.deleteMany({
        where: { id: testClient.id },
      });
    });

    it('should paginate clients', async () => {
      // Create multiple test clients
      const clients = await Promise.all([
        prisma.client.create({
          data: { name: 'Client 1', slug: `client-1-${Date.now()}` },
          include: { inspirationCategories: { select: { id: true, name: true, slug: true } } },
        }),
        prisma.client.create({
          data: { name: 'Client 2', slug: `client-2-${Date.now()}` },
          include: { inspirationCategories: { select: { id: true, name: true, slug: true } } },
        }),
        prisma.client.create({
          data: { name: 'Client 3', slug: `client-3-${Date.now()}` },
          include: { inspirationCategories: { select: { id: true, name: true, slug: true } } },
        }),
      ]);

      try {
        // Get first page
        const page1 = await clientRepo.listPaginated(2, undefined, 'next');
        expect(page1.items.length).toBeLessThanOrEqual(2);
        expect(page1.nextCursor).toBeDefined();
        expect(page1.hasMore).toBe(page1.items.length === 2);

        // Get second page if available
        if (page1.nextCursor && page1.hasMore) {
          const page2 = await clientRepo.listPaginated(2, page1.nextCursor, 'next');
          expect(page2.items.length).toBeLessThanOrEqual(2);
          // Items should be different
          if (page1.items.length > 0 && page2.items.length > 0) {
            expect(page2.items[0].id).not.toBe(page1.items[0].id);
          }
        }
      } finally {
        // Cleanup
        await Promise.all(clients.map(c => prisma.client.delete({ where: { id: c.id } })));
      }
    });

    it('should paginate templates by client', async () => {
      const templates = await Promise.all([
        prisma.posterTemplate.create({
          data: { name: 'Template 1', clientId: testClient.id },
        }),
        prisma.posterTemplate.create({
          data: { name: 'Template 2', clientId: testClient.id },
        }),
        prisma.posterTemplate.create({
          data: { name: 'Template 3', clientId: testClient.id },
        }),
      ]);

      try {
        // Get first page
        const page1 = await templateRepo.listByClientPaginated(testClient.id, 2, undefined, 'next');
        expect(page1.items.length).toBeLessThanOrEqual(2);
        expect(page1.nextCursor).toBeDefined();
        expect(page1.hasMore).toBe(page1.items.length === 2);

        // All items should belong to the client
        for (const item of page1.items) {
          expect(item.clientId).toBe(testClient.id);
        }
      } finally {
        await Promise.all(templates.map(t => prisma.posterTemplate.delete({ where: { id: t.id } })));
      }
    });

    it('should paginate social formats', async () => {
      const formats = await Promise.all([
        prisma.socialFormat.create({
          data: { name: 'Format 1', platform: 'Instagram', width: 1080, height: 1080, slug: `fmt-1-${Date.now()}` },
        }),
        prisma.socialFormat.create({
          data: { name: 'Format 2', platform: 'Facebook', width: 1200, height: 630, slug: `fmt-2-${Date.now()}` },
        }),
        prisma.socialFormat.create({
          data: { name: 'Format 3', platform: 'Twitter', width: 1024, height: 512, slug: `fmt-3-${Date.now()}` },
        }),
      ]);

      try {
        // Get paginated formats
        const page1 = await formatRepo.listPaginated(2, undefined, false, 'next');
        expect(page1.items.length).toBeLessThanOrEqual(2);

        // All should be social formats
        for (const item of page1.items) {
          expect(item.platform).toBeDefined();
          expect(item.width).toBeGreaterThan(0);
          expect(item.height).toBeGreaterThan(0);
        }
      } finally {
        await Promise.all(formats.map(f => prisma.socialFormat.delete({ where: { id: f.id } })));
      }
    });

    it('should paginate recipients by client', async () => {
      const recipients = await Promise.all([
        prisma.recipient.create({
          data: { name: 'Recipient 1', phone: '1234567890', clientId: testClient.id, valid: true },
        }),
        prisma.recipient.create({
          data: { name: 'Recipient 2', phone: '0987654321', clientId: testClient.id, valid: true },
        }),
        prisma.recipient.create({
          data: { name: 'Recipient 3', phone: '1111111111', clientId: testClient.id, valid: true },
        }),
      ]);

      try {
        // Get first page
        const page1 = await recipientRepo.listByClientPaginated(testClient.id, 2, undefined, 'next');
        expect(page1.items.length).toBeLessThanOrEqual(2);

        // All should belong to client
        for (const item of page1.items) {
          expect(item.clientId).toBe(testClient.id);
        }
      } finally {
        await Promise.all(recipients.map(r => prisma.recipient.delete({ where: { id: r.id } })));
      }
    });

    it('should paginate backwards when direction is prev', async () => {
      const clients = await Promise.all([
        prisma.client.create({
          data: { name: 'Prev Test 1', slug: `prev-1-${Date.now()}` },
          include: { inspirationCategories: { select: { id: true, name: true, slug: true } } },
        }),
        prisma.client.create({
          data: { name: 'Prev Test 2', slug: `prev-2-${Date.now()}` },
          include: { inspirationCategories: { select: { id: true, name: true, slug: true } } },
        }),
      ]);

      try {
        // Get all clients first
        const allPage = await clientRepo.listPaginated(100, undefined, 'next');
        if (allPage.items.length >= 2) {
          const lastId = allPage.items[allPage.items.length - 1].id;

          // Navigate backwards
          const prevPage = await clientRepo.listPaginated(2, lastId, 'prev');
          expect(prevPage.items.length).toBeGreaterThan(0);
        }
      } finally {
        await Promise.all(clients.map(c => prisma.client.delete({ where: { id: c.id } })));
      }
    });

    it('should handle empty results gracefully', async () => {
      // Create a client with no recipients
      const emptyResult = await recipientRepo.listByClientPaginated('non-existent-client-id', 50, undefined, 'next');
      expect(emptyResult.items.length).toBe(0);
      expect(emptyResult.nextCursor).toBeNull();
      expect(emptyResult.hasMore).toBe(false);
    });

    it('should respect limit boundaries', async () => {
      const timestamp = Date.now();
      const clients = await Promise.all([
        prisma.client.create({
          data: { name: 'Limit Test 1', slug: `limit-test-1-${timestamp}` },
          include: { inspirationCategories: { select: { id: true, name: true, slug: true } } },
        }),
        prisma.client.create({
          data: { name: 'Limit Test 2', slug: `limit-test-2-${timestamp}` },
          include: { inspirationCategories: { select: { id: true, name: true, slug: true } } },
        }),
      ]);

      try {
        // Test with small limit
        const result = await clientRepo.listPaginated(1, undefined, 'next');
        expect(result.items.length).toBeLessThanOrEqual(1);
      } finally {
        await Promise.all(clients.map(c => prisma.client.delete({ where: { id: c.id } })));
      }
    });
  });

  describe('Pagination response schema', () => {
    it('should return consistent pagination metadata', async () => {
      const result = await clientRepo.listPaginated(50, undefined, 'next');

      expect(result).toHaveProperty('items');
      expect(result).toHaveProperty('nextCursor');
      expect(result).toHaveProperty('hasMore');

      expect(Array.isArray(result.items)).toBe(true);
      expect(typeof result.hasMore).toBe('boolean');

      if (result.nextCursor) {
        expect(typeof result.nextCursor).toBe('string');
      }
    });
  });
});
