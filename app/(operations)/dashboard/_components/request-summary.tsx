"use client";

import { useQuery } from "@tanstack/react-query";
import type { RequestSummary } from "@/lib/requests";
import { fetchData, LoadError, useExpiredSession } from "./requests-query";
import { SummaryCards, SummarySkeleton } from "./summary-cards";

export function RequestSummarySection() {
  const summary = useQuery({
    queryKey: ["requests", "summary"],
    queryFn: ({ signal }) => fetchData<RequestSummary>("/api/requests/summary", signal),
  });
  const expired = useExpiredSession(summary.error);

  if (expired) return <p role="status">Returning to sign-in…</p>;
  if (summary.isPending) return <SummarySkeleton />;

  return (
    <section aria-label="Request summary">
      {summary.isError
        ? <LoadError message="Could not load the summary." retry={() => void summary.refetch()} />
        : <SummaryCards counts={summary.data} />}
    </section>
  );
}
