import { Suspense } from "react";
import { requireSession } from "@/lib/session";
import { RequestChartsSkeleton } from "./_components/request-charts-skeleton";
import { RequestSummarySection } from "./_components/request-summary";
import { RequestsSkeleton } from "./_components/requests-table/requests-skeleton";
import { RequestsTable } from "./_components/requests-table/requests-table";
import { SummarySkeleton } from "./_components/summary-cards";

async function ProtectedDashboard() {
	const session = await requireSession();
	const isAdmin = session.user.role === "admin";

	return (
		<>
			<RequestSummarySection />
			<Suspense fallback={<RequestsSkeleton />}>
				<RequestsTable isAdmin={isAdmin} />
			</Suspense>
		</>
	);
}

export default function DashboardPage() {
	return (
		<div className="grid gap-6 p-4 sm:p-6">
			<Suspense
				fallback={
					<>
						<div className="grid gap-4">
							<SummarySkeleton />
							<RequestChartsSkeleton />
						</div>
						<RequestsSkeleton />
					</>
				}
			>
				<ProtectedDashboard />
			</Suspense>
		</div>
	);
}
