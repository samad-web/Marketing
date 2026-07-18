import { z } from 'zod';

export const PaginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type Pagination = z.infer<typeof PaginationSchema>;

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
  hasMore: boolean;
}

export function calculatePagination(page: number, limit: number, total: number): {
  skip: number;
  take: number;
  pages: number;
  hasMore: boolean;
} {
  const skip = (page - 1) * limit;
  const take = limit;
  const pages = Math.ceil(total / limit);
  const hasMore = page < pages;
  return { skip, take, pages, hasMore };
}

export function createPaginatedResult<T>(
  items: T[],
  total: number,
  page: number,
  limit: number,
): PaginatedResult<T> {
  const pages = Math.ceil(total / limit);
  return {
    items,
    total,
    page,
    limit,
    pages,
    hasMore: page < pages,
  };
}
