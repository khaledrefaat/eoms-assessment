import type { ChartConfig } from "@/components/ui/chart";

export const trendChartConfig = {
	completed: {
		label: "Completed",
		color: "var(--primary)",
	},
	accepted: {
		label: "Accepted",
		color: "var(--chart-2)",
	},
	pending: {
		label: "Pending",
		color: "var(--chart-1)",
	},
	cancelled: {
		label: "Cancelled",
		color: "var(--chart-4)",
	},
} satisfies ChartConfig;
