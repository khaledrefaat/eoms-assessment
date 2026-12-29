"use client";

import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import type { RequestStatus, RequestSummary, SummaryRange } from "@/lib/requests";
import { summaryRanges } from "@/lib/requests";
import { cn } from "@/lib/utils";
import { trendChartConfig } from "./request-chart-config";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

const trendLegend: {
	status: RequestStatus;
	label: string;
	color: string;
}[] = [
	{ status: "completed", label: "Completed", color: "var(--primary)" },
	{ status: "accepted", label: "Accepted", color: "var(--chart-2)" },
	{ status: "pending", label: "Pending", color: "var(--chart-1)" },
	{ status: "cancelled", label: "Cancelled", color: "var(--chart-4)" },
];

export function RequestVolumeChart({ summary, range, isUpdating = false, onRangeChange }: {
	summary: RequestSummary;
	range: SummaryRange;
	isUpdating?: boolean;
	onRangeChange: (range: SummaryRange) => void;
}) {
	return (
		<div className="flex flex-col rounded-lg border bg-card p-4 sm:p-5">
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div>
					<h2 className="text-sm font-semibold text-foreground sm:text-base">
						Request volume by current status
					</h2>
					<p className="text-xs text-muted-foreground sm:text-sm">
						{range === "7d" ? "Daily" : range === "24h" ? "Two-hour" : "Hourly"} creation buckets (UTC), grouped by current status. Overall fulfillment: {summary.fulfillmentRate.toFixed(1)}%.
					</p>
				</div>

				<div
					role="group"
					aria-label="Trend time range"
					className="inline-flex items-center rounded-md border bg-muted/40 p-0.5"
				>
					{summaryRanges.map((option) => {
						const active = range === option;
						return (
							<button
								key={option}
								type="button"
								aria-pressed={active}
								onClick={() => onRangeChange(option)}
								className={cn(
									"rounded px-2.5 py-1 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
									active
										? "bg-card text-foreground shadow-xs"
										: "text-muted-foreground hover:text-foreground",
								)}
							>
								{option}
							</button>
						);
					})}
				</div>
			</div>

			<div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
				{trendLegend.map((item) => (
					<span key={item.status} className="inline-flex items-center gap-1.5">
						<span
							className="size-2.5 rounded-full"
							style={{ backgroundColor: item.color }}
							aria-hidden
						/>
						{item.label}
					</span>
				))}
			</div>

			<div
				className={cn(
					"mt-3 flex-1 transition-opacity",
					isUpdating && "opacity-60",
				)}
			>
				<ChartContainer config={trendChartConfig} className="h-52 w-full">
					<BarChart
						accessibilityLayer
						data={summary.trend}
						margin={{ top: 6, right: 8, bottom: 0, left: -18 }}
					>
						<CartesianGrid vertical={false} strokeDasharray="3 3" />
						<XAxis
							dataKey="label"
							tickLine={false}
							axisLine={false}
							tickMargin={8}
						/>
						<YAxis allowDecimals={false} tickLine={false} axisLine={false} />
						<ChartTooltip
							cursor={{ fill: "var(--muted)", opacity: 0.35 }}
							content={<ChartTooltipContent />}
						/>
						<Bar
							dataKey="completed"
							stackId="requests"
							fill="var(--primary)"
							maxBarSize={28}
						/>
						<Bar
							dataKey="accepted"
							stackId="requests"
							fill="var(--chart-2)"
							maxBarSize={28}
						/>
						<Bar
							dataKey="pending"
							stackId="requests"
							fill="var(--chart-1)"
							maxBarSize={28}
						/>
						<Bar
							dataKey="cancelled"
							stackId="requests"
							fill="var(--chart-4)"
							radius={[4, 4, 0, 0]}
							maxBarSize={28}
						/>
					</BarChart>
				</ChartContainer>
			</div>
		</div>
	);
}
