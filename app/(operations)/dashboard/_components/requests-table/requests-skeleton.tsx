import { Skeleton } from "@/components/ui/skeleton";
import { TableCell, TableRow } from "@/components/ui/table";
import { DEFAULT_REQUEST_PAGE_SIZE } from "@/lib/requests";
import { requestColumnIds } from "./request-columns";

function buildSkeletonRowIds(rows: number) {
  return Array.from({ length: rows }, (_, position) => `skeleton-row-${position + 1}`);
}

export function RequestRowsSkeleton({ rows, columnIds }: { rows: number; columnIds: readonly string[] }) {
  return buildSkeletonRowIds(rows).map((rowId) => (
    <TableRow key={rowId} aria-hidden>
      {columnIds.map((columnId) => (
        <TableCell key={`${rowId}-${columnId}`} className="px-4 py-3"><Skeleton className="h-5 w-16 max-w-full" /></TableCell>
      ))}
    </TableRow>
  ));
}

export function RequestsPaginationSkeleton() {
  return (
    <div aria-hidden className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-2">
      <Skeleton className="h-5 w-44" />
      <div className="flex items-center gap-2">
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-8 w-18" />
        <Skeleton className="h-8 w-12" />
      </div>
    </div>
  );
}

export function RequestsSkeleton() {
  return (
    <section aria-label="Requests" aria-busy="true" className="overflow-hidden rounded-lg border bg-card">
      <div className="flex gap-2 border-b p-4">
        <Skeleton className="h-8 w-64 max-w-[65%]" />
        <Skeleton className="h-8 w-24" />
      </div>
      <div className="h-10 border-b bg-muted" />
      {buildSkeletonRowIds(DEFAULT_REQUEST_PAGE_SIZE).map((rowId) => (
        <div key={rowId} className="flex gap-6 overflow-hidden border-b px-4 py-3 last:border-b-0">
          {requestColumnIds.map((columnId) => (
            <Skeleton key={`${rowId}-${columnId}`} className="h-4 w-20 shrink-0" />
          ))}
        </div>
      ))}
      <RequestsPaginationSkeleton />
    </section>
  );
}
