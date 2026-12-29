"use client";

import { Cell, Pie, PieChart } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import type { RequestStatus, RequestSummary } from "@/lib/requests";
import { trendChartConfig } from "./request-chart-config";

const distributionOrder: {
	status: RequestStatus;
	label: string;
	color: string;
}[] = [
	{ status: "completed", label: "Completed", color: "var(--primary)" },
	{ status: "pending", label: "Pending", color: "var(--chart-1)" },
	{ status: "accepted", label: "Accepted", color: "var(--chart-2)" },
	{ status: "cancelled", label: "Cancelled", color: "var(--chart-4)" },
];

export function RequestDistributionChart({ summary }: { summary: RequestSummary }) {
	const total = summary.total;
	const distribution = distributionOrder.map((item) => {
		const count = summary[item.status];
		const percent = total > 0 ? ((count / total) * 100).toFixed(1) : "0.0";
		return {
			...item,
			count,
			percent,
		};
	});
	return (
		<div className="flex flex-col justify-between rounded-lg border bg-card p-4 sm:p-5">
			<div>
				<h2 className="text-sm font-semibold text-foreground sm:text-base">
					Status distribution
				</h2>
				<p className="text-xs text-muted-foreground sm:text-sm">
					{total} total requests
				</p>
			</div>

			<div className="my-4 flex flex-wrap items-center justify-between gap-4">
				<div className="relative mx-auto size-36 shrink-0 sm:mx-0">
					<ChartContainer config={trendChartConfig} className="size-36">
						<PieChart>
							<ChartTooltip
								content={<ChartTooltipContent nameKey="label" hideLabel />}
							/>
							<Pie
								data={distribution}
								dataKey="count"
								nameKey="label"
								innerRadius={44}
								outerRadius={64}
								paddingAngle={2}
								strokeWidth={0}
							>
								{distribution.map((entry) => (
									<Cell key={entry.status} fill={entry.color} />
								))}
							</Pie>
						</PieChart>
					</ChartContainer>
					<div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
						<span className="text-2xl font-semibold tabular-nums text-foreground">
							{total}
						</span>
						<span className="text-xs text-muted-foreground">Total</span>
					</div>
				</div>

				<ul className="grid min-w-[140px] flex-1 gap-2 text-xs sm:text-sm">
					{distribution.map((item) => (
						<li
							key={item.status}
							className="flex items-center justify-between gap-3"
						>
							<span className="inline-flex items-center gap-2 text-foreground">
								<span
									className="size-2 rounded-full"
									style={{ backgroundColor: item.color }}
									aria-hidden
								/>
								{item.label}
							</span>
							<span className="font-mono text-muted-foreground tabular-nums">
								{item.percent}%
							</span>
						</li>
					))}
				</ul>
			</div>
		</div>
	);
}
