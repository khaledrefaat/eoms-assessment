import { Skeleton } from "@/components/ui/skeleton";

const PROVIDER_SKELETON_SLOTS = [
	"provider-skeleton-1",
	"provider-skeleton-2",
	"provider-skeleton-3",
	"provider-skeleton-4",
	"provider-skeleton-5",
	"provider-skeleton-6",
] as const;

export function MapSkeleton() {
	return (
		<div
			role="status"
			aria-label="Loading map"
			className="relative flex min-h-[420px] flex-1 items-center justify-center bg-muted/40 lg:min-h-0"
		>
			<div className="grid justify-items-center gap-2">
				<Skeleton className="h-5 w-36" />
				<Skeleton className="h-4 w-48" />
			</div>
		</div>
	);
}

export function LiveOperationsSkeleton() {
	return (
		<div
			role="status"
			aria-label="Loading live operations"
			aria-busy="true"
			className="grid min-h-[calc(100dvh-3.5rem)] grid-cols-1 lg:grid-cols-[20rem_1fr]"
		>
			<aside className="flex flex-col gap-3 border-b bg-card p-4 lg:border-r lg:border-b-0">
				<div className="flex items-center justify-between">
					<Skeleton className="h-5 w-28" />
					<Skeleton className="h-4 w-14" />
				</div>
				<Skeleton className="h-9 w-full" />
				<div className="grid gap-2.5">
					{PROVIDER_SKELETON_SLOTS.map((slotId) => (
						<div key={slotId} className="grid gap-2 rounded-lg border p-3">
							<div className="flex items-center justify-between gap-2">
								<Skeleton className="h-4 w-28" />
								<Skeleton className="h-5 w-20 rounded-full" />
							</div>
							<div className="flex items-center justify-between gap-2">
								<Skeleton className="h-3.5 w-32" />
								<Skeleton className="h-3.5 w-12" />
							</div>
						</div>
					))}
				</div>
			</aside>
			<MapSkeleton />
		</div>
	);
}
