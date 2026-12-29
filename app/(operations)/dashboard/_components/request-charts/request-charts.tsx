"use client";

import type { RequestSummary, SummaryRange } from "@/lib/requests";
import { RequestVolumeChart } from "./request-volume-chart";
import { RequestDistributionChart } from "./request-distribution-chart";

type Props = {
	summary: RequestSummary;
	range: SummaryRange;
	isUpdating?: boolean;
	onRangeChange: (range: SummaryRange) => void;
};

export function RequestAnalyticsCharts(props: Props) {
	return (
		<div role="region" aria-label="Request status breakdown chart"
			className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
			<RequestVolumeChart {...props} />
			<RequestDistributionChart summary={props.summary} />
		</div>
	);
}
