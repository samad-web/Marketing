import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';

/**
 * Cursor-based pagination utilities for efficient list endpoints.
 *
 * Problem solved: Prevents loading all records into memory.
 * Solution: Use cursor-based pagination with database queries.
 *
 * Cursor format: base64(id:timestamp) or just id for consistency.
 * Default limit: 50, max: 500
 */

export const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(500).default(50),
  cursor: z.string().optional(),
  direction: z.enum(['next', 'prev']).default('next').optional(),
});

export type PaginationParams = z.infer<typeof paginationSchema>;

/**
 * Encode cursor as base64(id) for safe transmission
 */
export function encodeCursor(id: string): string {
  return Buffer.from(id).toString('base64');
}

/**
 * Decode cursor from base64.
 *
 * Buffer.from(_, 'base64') never throws — it silently discards characters
 * outside the alphabet, so a tampered cursor would decode to garbage and be
 * used as an id. Validate the shape and require a clean round-trip instead.
 */
export function decodeCursor(cursor: string): string {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(cursor)) {
    throw new Error('Invalid cursor format');
  }
  const decoded = Buffer.from(cursor, 'base64').toString('utf-8');
  if (Buffer.from(decoded, 'utf-8').toString('base64') !== cursor) {
    throw new Error('Invalid cursor format');
  }
  return decoded;
}

/**
 * Pagination response wrapper ensures consistent API format
 */
export interface PaginatedResponse<T> {
  items: T[];
  pagination: {
    cursor: string | null;
    nextCursor: string | null;
    prevCursor: string | null;
    hasMore: boolean;
    limit: number;
    count: number;
  };
}

/**
 * Helper to build pagination response
 */
export function buildPaginationResponse<T>(
  items: T[],
  options: {
    limit: number;
    cursor?: string;
    getItemId: (item: T) => string;
  },
): PaginatedResponse<T> {
  const { limit, cursor, getItemId } = options;
  const hasMore = items.length > limit;

  // If we fetched one extra to detect hasMore, trim it
  const returnItems = hasMore ? items.slice(0, limit) : items;

  // Generate next/prev cursors from returned items
  const nextCursor = hasMore && returnItems.length > 0
    ? encodeCursor(getItemId(returnItems[returnItems.length - 1]))
    : null;

  const prevCursor = cursor ? cursor : null;

  return {
    items: returnItems,
    pagination: {
      cursor: cursor ? cursor : null,
      nextCursor,
      prevCursor,
      hasMore,
      limit,
      count: returnItems.length,
    },
  };
}

/**
 * Middleware to parse and validate pagination params
 */
export function parsePagination(req: Request, _res: Response, next: NextFunction) {
  const parsed = paginationSchema.safeParse({
    limit: req.query.limit,
    cursor: req.query.cursor,
    direction: req.query.direction,
  });

  if (!parsed.success) {
    return (req as any).paginationError = parsed.error.message;
  }

  (req as any).pagination = parsed.data;
  next();
}

/**
 * Pagination filter helpers for Prisma queries
 */
export function getCursorFilter<T extends { id: string; createdAt?: Date }>(
  cursor?: string,
  direction: 'next' | 'prev' = 'next',
): Record<string, unknown> | undefined {
  if (!cursor) return undefined;

  const decodedId = decodeCursor(cursor);

  if (direction === 'next') {
    return {
      OR: [
        { id: { gt: decodedId } },
      ],
    };
  }

  return {
    OR: [
      { id: { lt: decodedId } },
    ],
  };
}

/**
 * Order direction based on pagination direction
 */
export function getOrderDirection(direction: 'next' | 'prev' = 'next'): 'asc' | 'desc' {
  return direction === 'next' ? 'asc' : 'desc';
}
