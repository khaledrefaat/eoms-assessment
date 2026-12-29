import { Skeleton } from "@/components/ui/skeleton";
import { requireSession } from "@/lib/session";
import { SignOutButton } from "./sign-out-button";

export async function AccountFooter() {
	const { user } = await requireSession();
	return (
		<div className="grid gap-3 group-data-[collapsible=icon]:justify-items-center">
			<div className="group-data-[collapsible=icon]:hidden">
				<p className="truncate text-sm font-medium">{user.name}</p>
				<p className="text-xs text-primary">
					{user.role === "admin" ? "Operations Admin" : "Read-only Viewer"}
				</p>
			</div>
			<SignOutButton />
		</div>
	);
}

export function AccountSkeleton() {
	return (
		<div className="grid gap-2 group-data-[collapsible=icon]:justify-items-center" role="status" aria-label="Loading account">
			<Skeleton className="h-4 w-24 group-data-[collapsible=icon]:hidden" />
			<Skeleton className="h-3 w-20 group-data-[collapsible=icon]:hidden" />
			<Skeleton className="mt-1 h-8 w-20 group-data-[collapsible=icon]:mt-0 group-data-[collapsible=icon]:size-8" />
		</div>
	);
}
