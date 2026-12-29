import { Skeleton } from "@/components/ui/skeleton";

const LEGEND_SLOTS = [
	"chart-legend-1",
	"chart-legend-2",
	"chart-legend-3",
	"chart-legend-4",
] as const;

const BAR_SLOTS = [
	{ id: "chart-bar-1", heightClass: "h-16" },
	{ id: "chart-bar-2", heightClass: "h-24" },
	{ id: "chart-bar-3", heightClass: "h-28" },
	{ id: "chart-bar-4", heightClass: "h-32" },
	{ id: "chart-bar-5", heightClass: "h-36" },
	{ id: "chart-bar-6", heightClass: "h-44" },
	{ id: "chart-bar-7", heightClass: "h-44" },
	{ id: "chart-bar-8", heightClass: "h-40" },
	{ id: "chart-bar-9", heightClass: "h-36" },
	{ id: "chart-bar-10", heightClass: "h-28" },
	{ id: "chart-bar-11", heightClass: "h-24" },
	{ id: "chart-bar-12", heightClass: "h-20" },
] as const;

const DISTRIBUTION_SLOTS = [
	"chart-dist-1",
	"chart-dist-2",
	"chart-dist-3",
	"chart-dist-4",
] as const;

export function RequestChartsSkeleton() {
	return (
		<div
			role="status"
			aria-label="Loading request charts"
			aria-busy="true"
			className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"
		>
			<div className="flex flex-col rounded-lg border bg-card p-4 sm:p-5">
				<div className="flex flex-wrap items-start justify-between gap-3">
					<div className="grid gap-1.5">
						<Skeleton className="h-5 w-48" />
						<Skeleton className="h-4 w-64" />
					</div>
					<Skeleton className="h-7 w-32 rounded-md" />
				</div>

				<div className="mt-3 flex flex-wrap items-center gap-4">
					{LEGEND_SLOTS.map((slotId) => (
						<Skeleton key={slotId} className="h-3.5 w-16" />
					))}
				</div>

				<div className="mt-4 flex h-52 items-end gap-2 pt-4 sm:gap-3">
					{BAR_SLOTS.map((slot) => (
						<div key={slot.id} className="flex flex-1 flex-col items-center gap-2">
							<Skeleton className={`w-full max-w-7 rounded-t-sm ${slot.heightClass}`} />
							<Skeleton className="h-3 w-5" />
						</div>
					))}
				</div>
			</div>

			<div className="flex flex-col justify-between rounded-lg border bg-card p-4 sm:p-5">
				<div className="grid gap-1.5">
					<Skeleton className="h-5 w-36" />
					<Skeleton className="h-4 w-28" />
				</div>

				<div className="my-4 flex flex-wrap items-center justify-between gap-4">
					<Skeleton className="mx-auto size-36 shrink-0 rounded-full sm:mx-0" />
					<div className="grid min-w-[140px] flex-1 gap-2.5">
						{DISTRIBUTION_SLOTS.map((slotId) => (
							<div key={slotId} className="flex items-center justify-between gap-3">
								<Skeleton className="h-3.5 w-20" />
								<Skeleton className="h-3.5 w-10" />
							</div>
						))}
					</div>
				</div>

				<div className="grid gap-2 border-t pt-3">
					<div className="flex items-center justify-between gap-2">
						<Skeleton className="h-3.5 w-32" />
						<Skeleton className="h-3.5 w-12" />
					</div>
					<Skeleton className="h-1.5 w-full rounded-full" />
				</div>
			</div>
		</div>
	);
}
