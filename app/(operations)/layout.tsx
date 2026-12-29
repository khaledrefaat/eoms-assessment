import type { ReactNode } from "react";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { OperationsSidebar } from "./_components/operations-sidebar";

export default function OperationsLayout({ children }: { children: ReactNode }) {
	return (
		<SidebarProvider className="[--sidebar-desktop-width:14rem]">
			<OperationsSidebar />
			<SidebarInset className="min-w-0 bg-background">
				<header className="flex h-14 items-center gap-2 border-b bg-card px-4 sm:px-6">
					<SidebarTrigger className="size-8 rounded-md border" />
					<h1 className="text-sm font-semibold sm:text-base">Service Request Operations</h1>
				</header>
				{children}
			</SidebarInset>
		</SidebarProvider>
	);
}
