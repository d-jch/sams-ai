import type { PaginatedResult } from "./domain/types.ts";

export function paginateParams(
  page?: string | number,
  limit?: string | number,
): { page: number; limit: number; offset: number } {
  const p = Math.max(1, parseInt(String(page ?? "1")));
  const l = Math.min(100, Math.max(1, parseInt(String(limit ?? "20"))));
  return { page: p, limit: l, offset: (p - 1) * l };
}

export function paginatedResult<T>(
  items: T[],
  total: number,
  page: number,
  limit: number,
): PaginatedResult<T> {
  return {
    items,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}
