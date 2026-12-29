import type { ReactNode } from "react";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { LiveSyncProvider } from "./_components/live-sync/live-sync-provider";
import { OperationsHeader } from "./_components/operations-header";
import { OperationsQueryProvider } from "./_components/operations-query";
import { OperationsSidebar } from "./_components/operations-sidebar";

export default function OperationsLayout({
	children,
}: {
	children: ReactNode;
}) {
	return (
		<OperationsQueryProvider>
			<LiveSyncProvider>
				<SidebarProvider className="[--sidebar-desktop-width:14rem]">
					<OperationsSidebar />
					<SidebarInset className="min-w-0 bg-background">
						<OperationsHeader />
						{children}
					</SidebarInset>
				</SidebarProvider>
			</LiveSyncProvider>
		</OperationsQueryProvider>
	);
}
