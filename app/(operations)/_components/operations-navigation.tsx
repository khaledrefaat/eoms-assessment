"use client";

import { Inbox, MapPin } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	useSidebar,
} from "@/components/ui/sidebar";

export function OperationsNavigation() {
	const pathname = usePathname();
	const { isMobile, setOpenMobile } = useSidebar();
	const isRequests =
		pathname === "/dashboard" || pathname.startsWith("/dashboard/");
	const isLive = pathname === "/live" || pathname.startsWith("/live/");

	function closeMobileSidebar() {
		if (isMobile) setOpenMobile(false);
	}

	return (
		<nav aria-label="Operations">
			<SidebarMenu>
				<SidebarMenuItem>
					<SidebarMenuButton isActive={isRequests} tooltip="Requests" asChild>
						<Link
							href="/dashboard"
							onClick={closeMobileSidebar}
							aria-current={isRequests ? "page" : undefined}
							aria-label="Requests"
						>
							<Inbox
								className={isRequests ? "text-primary" : undefined}
								aria-hidden
							/>
							<span>Requests</span>
						</Link>
					</SidebarMenuButton>
				</SidebarMenuItem>
				<SidebarMenuItem>
					<SidebarMenuButton
						isActive={isLive}
						tooltip="Live operations"
						asChild
					>
						<Link
							href="/live"
							onClick={closeMobileSidebar}
							aria-current={isLive ? "page" : undefined}
							aria-label="Live operations"
						>
							<MapPin
								className={isLive ? "text-primary" : undefined}
								aria-hidden
							/>
							<span>Live operations</span>
						</Link>
					</SidebarMenuButton>
				</SidebarMenuItem>
			</SidebarMenu>
		</nav>
	);
}
