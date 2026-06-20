import type { PaginatedResult } from "./domain/types.ts";

export function paginateParams(
  page?: string | number,
  limit?: string | number,
): { page: number; limit: number; offset: number } {
  const parsedPage = parseInt(String(page ?? "1"));
  const parsedLimit = parseInt(String(limit ?? "20"));
  const p = Number.isFinite(parsedPage) ? Math.max(1, parsedPage) : 1;
  const l = Number.isFinite(parsedLimit)
    ? Math.min(100, Math.max(1, parsedLimit))
    : 20;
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
