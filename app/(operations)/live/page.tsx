import { Suspense } from "react";
import { requireSession } from "@/lib/session";
import { LiveOperationsWorkspace } from "./_components/live-operations-workspace";
import { LiveOperationsSkeleton } from "./_components/live-skeleton";

async function ProtectedLiveOperations() {
	await requireSession();
	return <LiveOperationsWorkspace />;
}

export default function LiveOperationsPage() {
	return (
		<Suspense fallback={<LiveOperationsSkeleton />}>
			<ProtectedLiveOperations />
		</Suspense>
	);
}
