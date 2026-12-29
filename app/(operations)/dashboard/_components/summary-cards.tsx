import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { requestStatuses, type RequestSummary } from "@/lib/requests";
import { statuses } from "./request-statuses";

export function SummaryCards({ counts }: { counts?: RequestSummary }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      {requestStatuses.map((key) => {
        const status = statuses[key];
        return (
          <div key={key} className="rounded-lg border bg-card p-3 sm:p-4">
            <Badge className={status.color}>{status.label}</Badge>
            {counts ? (
              <p data-testid={`request-count-${key}`} className="mt-2 text-3xl font-semibold tabular-nums sm:text-4xl">{counts[key]}</p>
            ) : <Skeleton className="mt-2 h-9 w-12" />}
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">{status.description}</p>
          </div>
        );
      })}
    </div>
  );
}

export function SummarySkeleton() {
  return <section aria-label="Request summary" aria-busy="true"><SummaryCards /></section>;
}
