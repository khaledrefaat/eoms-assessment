"use client";

import { Inbox } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";

export function OperationsNavigation() {
	const pathname = usePathname();
	const isRequests = pathname === "/dashboard" || pathname.startsWith("/dashboard/");

	return (
		<nav aria-label="Operations">
			<SidebarMenu>
				<SidebarMenuItem>
					<SidebarMenuButton isActive={isRequests} tooltip="Requests" asChild>
						<Link href="/dashboard" aria-current={isRequests ? "page" : undefined} aria-label="Requests">
							<Inbox className={isRequests ? "text-primary" : undefined} aria-hidden />
							<span>Requests</span>
						</Link>
					</SidebarMenuButton>
				</SidebarMenuItem>
			</SidebarMenu>
		</nav>
	);
}
