import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { getCurrentSession } from "@/lib/session";
import { SignOutButton } from "./sign-out-button";

async function DashboardContent() {
	const session = await getCurrentSession();
	if (!session) redirect("/sign-in");

	return (
		<div className="flex flex-wrap items-start justify-between gap-4">
			<div className="space-y-2">
				<h1 className="text-xl font-semibold">Service Request Operations</h1>
				<p className="text-sm text-muted-foreground">{session.user.name}</p>
				<Badge variant="secondary">
					{session.user.role === "admin"
						? "Operations Admin"
						: "Read-only Viewer"}
				</Badge>
			</div>
			<SignOutButton />
		</div>
	);
}

export default function DashboardPage() {
	return (
		<main className="mx-auto w-full max-w-6xl p-6">
			<Suspense fallback={<p role="status">Loading dashboard…</p>}>
				<DashboardContent />
			</Suspense>
		</main>
	);
}
