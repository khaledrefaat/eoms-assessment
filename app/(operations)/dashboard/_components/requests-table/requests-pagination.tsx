import { Button } from "@/components/ui/button";
import type { RequestPage } from "@/lib/requests";

type Props = {
  data: RequestPage;
  disabled?: boolean;
  onPageChange: (page: number) => void;
};

export function RequestsPagination({ data, disabled = false, onPageChange }: Props) {
  const { page, pageSize, total, rows } = data;
  const shown = rows.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const start = shown ? (page - 1) * pageSize + 1 : 0;
  const end = shown ? start + shown - 1 : 0;

  return (
    <footer className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-2 text-sm text-muted-foreground">
      <span aria-live="polite">{shown ? `Showing ${start}–${end} of ${total} requests` : `${total} requests`}</span>
      <div className="flex items-center gap-2">
        {page <= pageCount && <span>Page {page} of {pageCount}</span>}
        <Button size="sm" variant="outline" disabled={disabled || page <= 1}
          onClick={() => onPageChange(Math.min(pageCount, page - 1))}>Previous</Button>
        <Button size="sm" variant="outline" disabled={disabled || page >= pageCount}
          onClick={() => onPageChange(page + 1)}>Next</Button>
      </div>
    </footer>
  );
}
