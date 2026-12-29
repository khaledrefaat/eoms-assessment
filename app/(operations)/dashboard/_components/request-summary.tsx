"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { lazy, Suspense, useState } from "react";
import type { RequestSummary, SummaryRange } from "@/lib/requests";
import {
	fetchData,
	LoadError,
	useExpiredSession,
} from "../../_components/operations-query";
import { RequestChartsSkeleton } from "./request-charts-skeleton";
import { SummaryCards, SummarySkeleton } from "./summary-cards";

const RequestAnalyticsCharts = lazy(() =>
	import("./request-charts/request-charts").then((mod) => ({
		default: mod.RequestAnalyticsCharts,
	})),
);

export function RequestSummarySection() {
	const [range, setRange] = useState<SummaryRange>("12h");
	const summary = useQuery({
		queryKey: ["requests", "summary", range],
		queryFn: ({ signal }) =>
			fetchData<RequestSummary>(`/api/requests/summary?range=${range}`, {
				signal,
			}),
		placeholderData: keepPreviousData,
	});
	const expired = useExpiredSession(summary.error);

	if (expired) return <p role="status">Returning to sign-in…</p>;
	if (summary.isPending) {
		return (
			<div className="grid gap-4">
				<SummarySkeleton />
				<RequestChartsSkeleton />
			</div>
		);
	}

	return (
		<section aria-label="Request summary" className="grid gap-4">
			{summary.isError ? (
				<LoadError
					message="Could not load the summary."
					retry={() => void summary.refetch()}
				/>
			) : (
				<>
					<SummaryCards counts={summary.data} />
					<Suspense fallback={<RequestChartsSkeleton />}>
						<RequestAnalyticsCharts
							summary={summary.data}
							range={range}
							isUpdating={summary.isPlaceholderData}
							onRangeChange={setRange}
						/>
					</Suspense>
				</>
			)}
		</section>
	);
}
