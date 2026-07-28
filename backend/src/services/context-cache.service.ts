/**
 * Context Cache Service — Cache generation contexts with smart invalidation
 * Phase 4: Enables fast context reuse and invalidates on data changes
 */
import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';
import type { GenerationContext } from './context-builder.service.js';

export interface CachedContext {
  clientId: string;
  contextHash: string;
  context: GenerationContext;
  createdAt: Date;
  expiresAt: Date;
  hitCount: number;
  lastAccessedAt: Date;
}

export class ContextCacheService {
  private cache: Map<string, CachedContext> = new Map();
  private readonly CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
  private readonly MAX_CACHE_SIZE = 10000;

  /**
   * Get cached context if available and fresh
   */
  async getContext(clientId: string, contextHash: string): Promise<GenerationContext | null> {
    const key = `${clientId}:${contextHash}`;
    const cached = this.cache.get(key);

    if (!cached) {
      logger.debug('Cache miss', { clientId, contextHash });
      return null;
    }

    if (new Date() > cached.expiresAt) {
      this.cache.delete(key);
      logger.debug('Cache expired', { clientId, contextHash });
      return null;
    }

    cached.hitCount++;
    cached.lastAccessedAt = new Date();
    logger.debug('Cache hit', { clientId, contextHash, hitCount: cached.hitCount });

    return cached.context;
  }

  /**
   * Store context in cache
   */
  async setContext(
    clientId: string,
    contextHash: string,
    context: GenerationContext,
  ): Promise<void> {
    const key = `${clientId}:${contextHash}`;

    if (this.cache.size >= this.MAX_CACHE_SIZE) {
      this.evictOldest();
    }

    this.cache.set(key, {
      clientId,
      contextHash,
      context,
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + this.CACHE_TTL_MS),
      hitCount: 0,
      lastAccessedAt: new Date(),
    });

    logger.debug('Context cached', { clientId, contextHash });
  }

  /**
   * Invalidate all contexts for a client
   * Called when Brand Kit, Memories, or Templates change
   */
  async invalidateClient(clientId: string, reason: string): Promise<number> {
    let invalidated = 0;

    for (const [key, cached] of Array.from(this.cache.entries())) {
      if (cached.clientId === clientId) {
        this.cache.delete(key);
        invalidated++;
      }
    }

    logger.info('Client context cache invalidated', {
      clientId,
      reason,
      entriesCleared: invalidated,
    });

    return invalidated;
  }

  /**
   * Invalidate specific context hash
   */
  async invalidateHash(clientId: string, contextHash: string, reason: string): Promise<boolean> {
    const key = `${clientId}:${contextHash}`;
    const exists = this.cache.has(key);

    if (exists) {
      this.cache.delete(key);
      logger.info('Context hash invalidated', { clientId, contextHash, reason });
    }

    return exists;
  }

  /**
   * Clear all caches
   */
  async clearAll(): Promise<number> {
    const size = this.cache.size;
    this.cache.clear();
    logger.info('All context caches cleared', { entriesCleared: size });
    return size;
  }

  /**
   * Get cache statistics
   */
  getStats(): {
    size: number;
    maxSize: number;
    ttlMs: number;
    byClient: Record<string, number>;
  } {
    const byClient: Record<string, number> = {};

    for (const cached of this.cache.values()) {
      byClient[cached.clientId] = (byClient[cached.clientId] || 0) + 1;
    }

    return {
      size: this.cache.size,
      maxSize: this.MAX_CACHE_SIZE,
      ttlMs: this.CACHE_TTL_MS,
      byClient,
    };
  }

  /**
   * Private: Evict oldest entries when cache is full
   */
  private evictOldest(): void {
    const entries = Array.from(this.cache.entries()).sort(
      (a, b) => a[1].lastAccessedAt.getTime() - b[1].lastAccessedAt.getTime(),
    );

    const toEvict = Math.max(1, Math.floor(this.MAX_CACHE_SIZE * 0.1)); // Evict 10%
    for (let i = 0; i < toEvict && i < entries.length; i++) {
      this.cache.delete(entries[i][0]);
    }

    logger.debug('Cache evicted', { entriesRemoved: toEvict });
  }

  /**
   * Cleanup expired entries periodically
   */
  async cleanupExpired(): Promise<number> {
    let removed = 0;
    const now = new Date();

    for (const [key, cached] of Array.from(this.cache.entries())) {
      if (now > cached.expiresAt) {
        this.cache.delete(key);
        removed++;
      }
    }

    if (removed > 0) {
      logger.debug('Expired cache entries cleaned up', { entriesRemoved: removed });
    }

    return removed;
  }
}

export const contextCache = new ContextCacheService();
