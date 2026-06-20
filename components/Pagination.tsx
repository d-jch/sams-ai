interface PaginationProps {
  page: number;
  totalPages: number;
  baseUrl: string;
}

export function Pagination({ page, totalPages, baseUrl }: PaginationProps) {
  if (totalPages <= 1) return null;

  const sep = baseUrl.includes("?") ? "&" : "?";

  return (
    <div class="flex items-center justify-center gap-2 mt-4">
      <span class="text-xs font-mono text-base-content/60 mr-2">
        {page} / {totalPages}
      </span>
      <div class="join">
        {page > 1 && (
          <a
            href={`${baseUrl}${sep}page=${page - 1}`}
            class="btn btn-sm join-item"
          >
            «
          </a>
        )}
        {page < totalPages && (
          <a
            href={`${baseUrl}${sep}page=${page + 1}`}
            class="btn btn-sm join-item"
          >
            »
          </a>
        )}
      </div>
    </div>
  );
}
