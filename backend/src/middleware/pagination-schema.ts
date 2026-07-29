/**
 * Pagination Response Schema
 *
 * All list endpoints now support cursor-based pagination with a consistent response format.
 *
 * Problem Fixed: Issue #14 - No pagination, all records loaded into memory
 * Solution: Cursor-based pagination with database queries
 *
 * @see middleware/pagination.ts for utilities
 * @see repositories/index.ts for paginated methods
 * @see controllers/ for endpoint implementations
 */

/**
 * Request Query Parameters
 */
export interface PaginationQuery {
  /** Maximum number of items to return (1-500, default: 50) */
  limit?: string | number;

  /** Cursor from previous response to continue pagination */
  cursor?: string;

  /** Direction of pagination: 'next' (default) or 'prev' */
  direction?: 'next' | 'prev';
}

/**
 * Response Pagination Metadata
 */
export interface PaginationMetadata {
  /** The cursor used in the request (or null if first page) */
  cursor: string | null;

  /** Cursor for the next page (null if no more items) */
  nextCursor: string | null;

  /** Whether there are more items after this page */
  hasMore: boolean;

  /** Limit used in this request */
  limit: number;

  /** Number of items returned in this response */
  count: number;
}

/**
 * Generic Paginated List Response
 *
 * @template T The type of items in the list
 */
export interface PaginatedListResponse<T> {
  /** The list of items for this page */
  items: T[];

  /** Pagination metadata */
  pagination: PaginationMetadata;
}

/**
 * Example Request
 *
 * GET /clients?limit=50&cursor=abc123&direction=next
 * GET /clients/client-id/recipients?limit=25
 * GET /social-formats?activeOnly=true&limit=100
 * GET /users?limit=50&cursor=prev-cursor
 */

/**
 * Example Response
 *
 * {
 *   "items": [
 *     { "id": "123", "name": "Item 1", ... },
 *     { "id": "456", "name": "Item 2", ... }
 *   ],
 *   "pagination": {
 *     "cursor": "abc123",
 *     "nextCursor": "def456",
 *     "hasMore": true,
 *     "limit": 50,
 *     "count": 2
 *   }
 * }
 */

/**
 * Pagination Strategy
 *
 * Cursor-based pagination advantages over offset-based:
 * 1. More efficient for large datasets (no N+1 offset scans)
 * 2. Consistent results if data changes during navigation
 * 3. Works well with distributed databases
 * 4. No need to count total records
 *
 * Implementation:
 * - Cursor is base64-encoded ID
 * - We fetch limit+1 items to detect if hasMore
 * - IDs are globally unique (CUID), enabling consistent ordering
 * - Default sort: ID ascending (stable ordering)
 */

/**
 * List Endpoints with Pagination Support (as of Issue #14)
 *
 * Global:
 * - GET /clients
 * - GET /social-formats
 * - GET /users
 * - GET /inspirations/categories
 *
 * Client-scoped:
 * - GET /clients/:id/recipients
 * - GET /clients/:id/posters
 * - GET /clients/:id/templates
 * - GET /clients/:id/assets
 * - GET /clients/:id/asset-schedules
 *
 * All endpoints accept: limit (1-500, default 50), cursor, direction (next/prev)
 * All endpoints return: items[] + pagination metadata
 */

export const paginationExamples = {
  // First page request
  firstPage: {
    url: 'GET /clients?limit=50',
    response: {
      items: [
        { id: 'c1', name: 'Client 1', slug: 'client-1' },
        { id: 'c2', name: 'Client 2', slug: 'client-2' },
      ],
      pagination: {
        cursor: null,
        nextCursor: 'YzI=', // base64('c2')
        hasMore: true,
        limit: 50,
        count: 2,
      },
    },
  },

  // Second page request using cursor
  secondPage: {
    url: 'GET /clients?limit=50&cursor=YzI=&direction=next',
    response: {
      items: [
        { id: 'c3', name: 'Client 3', slug: 'client-3' },
        { id: 'c4', name: 'Client 4', slug: 'client-4' },
      ],
      pagination: {
        cursor: 'YzI=',
        nextCursor: 'YzQ=', // base64('c4')
        hasMore: true,
        limit: 50,
        count: 2,
      },
    },
  },

  // Last page (hasMore = false)
  lastPage: {
    url: 'GET /clients?limit=50&cursor=YzQ=&direction=next',
    response: {
      items: [
        { id: 'c5', name: 'Client 5', slug: 'client-5' },
      ],
      pagination: {
        cursor: 'YzQ=',
        nextCursor: null,
        hasMore: false,
        limit: 50,
        count: 1,
      },
    },
  },

  // Navigate backwards
  backwards: {
    url: 'GET /clients?limit=50&cursor=YzM=&direction=prev',
    response: {
      items: [
        { id: 'c1', name: 'Client 1', slug: 'client-1' },
        { id: 'c2', name: 'Client 2', slug: 'client-2' },
      ],
      pagination: {
        cursor: 'YzM=',
        nextCursor: 'YzI=',
        hasMore: true,
        limit: 50,
        count: 2,
      },
    },
  },
};
