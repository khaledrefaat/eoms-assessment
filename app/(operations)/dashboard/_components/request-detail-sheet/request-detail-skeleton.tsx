import { Skeleton } from "@/components/ui/skeleton";

const DETAIL_SKELETON_ROWS = [
	"detail-row-1",
	"detail-row-2",
	"detail-row-3",
	"detail-row-4",
] as const;

export function RequestDetailSkeleton() {
	return (
		<div
			className="grid gap-4 px-4"
			role="status"
			aria-label="Loading request details"
		>
			<Skeleton className="h-6 w-24" />
			{DETAIL_SKELETON_ROWS.map((slotId) => (
				<Skeleton key={slotId} className="h-10 w-full" />
			))}
		</div>
	);
}
