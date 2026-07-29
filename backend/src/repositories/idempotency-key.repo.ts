import crypto from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';

interface CachedResponse {
  responseBody: any;
  responseStatus: number;
  createdAt: Date;
}

interface IdempotencyKeyRecord {
  id: string;
  clientId: string;
  idempotencyKey: string;
  method: string;
  endpoint: string;
  requestHash: string;
  responseBody: any;
  responseStatus: number;
  createdAt: Date;
  expiresAt: Date;
}

const IDEMPOTENCY_KEY_EXPIRATION_HOURS = 24;

export const idempotencyKeyRepo = {
  /**
   * Get a cached response for an idempotency key.
   * Returns null if not found or expired.
   */
  async get(clientId: string, idempotencyKey: string): Promise<CachedResponse | null> {
    try {
      const record = await prisma.idempotencyKey.findUnique({
        where: {
          clientId_idempotencyKey: {
            clientId,
            idempotencyKey,
          },
        },
      });

      if (!record) return null;

      // Check expiration
      const now = new Date();
      if (record.expiresAt < now) {
        logger.info('Idempotency key expired', { clientId, idempotencyKey });
        return null;
      }

      return {
        responseBody: record.responseBody,
        responseStatus: record.responseStatus,
        createdAt: record.createdAt,
      };
    } catch (err) {
      logger.error('Error fetching idempotency key', {
        clientId,
        idempotencyKey,
        error: err instanceof Error ? err.message : String(err),
      });
      return null;
    }
  },

  /**
   * Verify that the request body matches the cached request body.
   * If they don't match, the client is trying to reuse the key with different data.
   */
  async verifyRequestHash(
    clientId: string,
    idempotencyKey: string,
    requestHash: string,
  ): Promise<boolean> {
    try {
      const record = await prisma.idempotencyKey.findUnique({
        where: {
          clientId_idempotencyKey: {
            clientId,
            idempotencyKey,
          },
        },
      });

      if (!record) return true; // No record to verify against

      return record.requestHash === requestHash;
    } catch (err) {
      logger.error('Error verifying idempotency key hash', {
        clientId,
        idempotencyKey,
        error: err instanceof Error ? err.message : String(err),
      });
      return true; // Fail open
    }
  },

  /**
   * Store or update an idempotency key with the response.
   */
  async store(
    clientId: string,
    idempotencyKey: string,
    method: string,
    endpoint: string,
    requestHash: string,
    responseBody: any,
    responseStatus: number,
  ): Promise<IdempotencyKeyRecord> {
    try {
      const expiresAt = new Date(Date.now() + IDEMPOTENCY_KEY_EXPIRATION_HOURS * 60 * 60 * 1000);

      const record = await prisma.idempotencyKey.upsert({
        where: {
          clientId_idempotencyKey: {
            clientId,
            idempotencyKey,
          },
        },
        update: {
          responseBody,
          responseStatus,
          expiresAt,
        },
        create: {
          clientId,
          idempotencyKey,
          method,
          endpoint,
          requestHash,
          responseBody,
          responseStatus,
          expiresAt,
        },
      });

      logger.info('Stored idempotency key', {
        clientId,
        idempotencyKey,
        status: responseStatus,
        endpoint,
      });

      return record;
    } catch (err) {
      logger.error('Error storing idempotency key', {
        clientId,
        idempotencyKey,
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  },

  /**
   * Clean up expired idempotency keys.
   */
  async cleanup(): Promise<number> {
    try {
      const result = await prisma.idempotencyKey.deleteMany({
        where: {
          expiresAt: {
            lt: new Date(),
          },
        },
      });

      logger.info('Cleaned up expired idempotency keys', { count: result.count });
      return result.count;
    } catch (err) {
      logger.error('Error cleaning up idempotency keys', {
        error: err instanceof Error ? err.message : String(err),
      });
      return 0;
    }
  },

  /**
   * Delete all idempotency keys for a client.
   */
  async deleteByClient(clientId: string): Promise<number> {
    try {
      const result = await prisma.idempotencyKey.deleteMany({
        where: { clientId },
      });

      logger.info('Deleted idempotency keys for client', { clientId, count: result.count });
      return result.count;
    } catch (err) {
      logger.error('Error deleting idempotency keys for client', {
        clientId,
        error: err instanceof Error ? err.message : String(err),
      });
      return 0;
    }
  },

  /**
   * Get all idempotency keys for a client (for audit/debugging).
   */
  async getByClient(clientId: string, limit: number = 100): Promise<IdempotencyKeyRecord[]> {
    try {
      return await prisma.idempotencyKey.findMany({
        where: { clientId },
        orderBy: { createdAt: 'desc' },
        take: limit,
      });
    } catch (err) {
      logger.error('Error fetching idempotency keys for client', {
        clientId,
        error: err instanceof Error ? err.message : String(err),
      });
      return [];
    }
  },

  /**
   * Get statistics about idempotency keys.
   */
  async getStats(): Promise<{
    totalKeys: number;
    expiredKeys: number;
    activeKeys: number;
    oldestExpiry: Date | null;
  }> {
    try {
      const now = new Date();

      const [total, expired] = await Promise.all([
        prisma.idempotencyKey.count(),
        prisma.idempotencyKey.count({
          where: { expiresAt: { lt: now } },
        }),
      ]);

      const oldest = await prisma.idempotencyKey.findFirst({
        where: { expiresAt: { gte: now } },
        orderBy: { expiresAt: 'asc' },
        select: { expiresAt: true },
      });

      return {
        totalKeys: total,
        expiredKeys: expired,
        activeKeys: total - expired,
        oldestExpiry: oldest?.expiresAt ?? null,
      };
    } catch (err) {
      logger.error('Error getting idempotency key statistics', {
        error: err instanceof Error ? err.message : String(err),
      });

      return {
        totalKeys: 0,
        expiredKeys: 0,
        activeKeys: 0,
        oldestExpiry: null,
      };
    }
  },
};

/**
 * Helper to hash request body.
 */
export function hashRequestBody(body: unknown): string {
  const json = JSON.stringify(body || {});
  return crypto.createHash('sha256').update(json).digest('hex');
}
