import { Compass } from "lucide-react";
import { Suspense } from "react";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AccountFooter, AccountSkeleton } from "./account-footer";
import { OperationsNavigation } from "./operations-navigation";

export function OperationsSidebar() {
	return (
		<TooltipProvider>
			<Sidebar collapsible="icon">
				<SidebarHeader className="p-4 group-data-[collapsible=icon]:p-2">
					<div className="flex items-center gap-2 overflow-hidden font-semibold">
						<span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
							<Compass className="size-4" aria-hidden />
						</span>
						<span className="group-data-[collapsible=icon]:hidden">
							MetroDispatch
						</span>
					</div>
				</SidebarHeader>
				<SidebarContent className="px-4 group-data-[collapsible=icon]:px-2">
					<OperationsNavigation />
				</SidebarContent>
				<SidebarFooter className="border-t p-4 group-data-[collapsible=icon]:p-2">
					<Suspense fallback={<AccountSkeleton />}>
						<AccountFooter />
					</Suspense>
				</SidebarFooter>
			</Sidebar>
		</TooltipProvider>
	);
}
