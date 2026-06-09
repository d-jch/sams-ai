interface PaginationProps {
  page: number;
  totalPages: number;
  baseUrl: string;
}

export function Pagination({ page, totalPages, baseUrl }: PaginationProps) {
  if (totalPages <= 1) return null;

  const sep = baseUrl.includes("?") ? "&" : "?";

  return (
    <div class="sams-pagination">
      <span style="font-family: 'JetBrains Mono', monospace; font-size: 0.72rem; color: var(--muted); margin-right: 0.75rem;">
        {page} / {totalPages}
      </span>
      {page > 1 && (
        <a
          href={`${baseUrl}${sep}page=${page - 1}`}
          class="sams-page-btn"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </a>
      )}
      {page < totalPages && (
        <a
          href={`${baseUrl}${sep}page=${page + 1}`}
          class="sams-page-btn"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </a>
      )}
    </div>
  );
}
