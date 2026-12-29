import { Suspense } from "react";
import { requireSession } from "@/lib/session";
import { RequestSummarySection } from "./_components/request-summary";
import { RequestsQueryProvider } from "./_components/requests-query";
import { RequestsSkeleton } from "./_components/requests-table/requests-skeleton";
import { RequestsTable } from "./_components/requests-table/requests-table";
import { SummarySkeleton } from "./_components/summary-cards";

async function ProtectedDashboard() {
	await requireSession();

	return (
		<RequestsQueryProvider>
			<RequestSummarySection />
			<Suspense fallback={<RequestsSkeleton />}>
				<RequestsTable />
			</Suspense>
		</RequestsQueryProvider>
	);
}

export default function DashboardPage() {
	return (
		<div className="grid gap-6 p-4 sm:p-6">
			<Suspense fallback={<><SummarySkeleton /><RequestsSkeleton /></>}>
				<ProtectedDashboard />
			</Suspense>
		</div>
	);
}
