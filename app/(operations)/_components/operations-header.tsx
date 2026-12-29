"use client";

import { ArrowLeft, Radio, RefreshCw, WifiOff } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import {
	type LiveConnectionStatus,
	useLiveConnection,
} from "./live-sync/live-sync-provider";

const connectionStyles: Record<
	LiveConnectionStatus,
	{ label: string; className: string }
> = {
	connected: {
		label: "Connected",
		className: "bg-status-success text-status-success-foreground",
	},
	connecting: {
		label: "Connecting…",
		className: "bg-status-inactive text-status-inactive-foreground",
	},
	reconnecting: {
		label: "Reconnecting…",
		className: "bg-status-warning text-status-warning-foreground",
	},
	disconnected: {
		label: "Disconnected",
		className: "bg-status-inactive text-status-inactive-foreground",
	},
};

export function OperationsHeader() {
	const pathname = usePathname();
	const { status, transport, disconnect, reconnect } = useLiveConnection();
	const isLive = pathname === "/live" || pathname.startsWith("/live/");
	const title = isLive ? "Live Operations" : "Service Request Operations";
	const badge = connectionStyles[status];
	const suffix =
		status === "connected" ? ` · ${transport.toUpperCase()}` : "";
	const isDisconnected = status === "disconnected";

	return (
		<header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b bg-card px-4 sm:px-6">
			<div className="flex min-w-0 items-center gap-2">
				<SidebarTrigger className="size-8 shrink-0 rounded-md border" />
				{isLive && (
					<Button
						asChild
						variant="ghost"
						size="icon-sm"
						className="shrink-0 md:hidden"
					>
						<Link href="/dashboard" aria-label="Back to Requests">
							<ArrowLeft className="size-4" aria-hidden />
						</Link>
					</Button>
				)}
				<h1 className="truncate text-sm font-semibold sm:text-base">{title}</h1>
			</div>
			<div className="flex shrink-0 items-center gap-2">
				<Badge
					role="status"
					aria-live="polite"
					aria-label={`${badge.label}${suffix}`}
					title={`${badge.label}${suffix}`}
					className={cn(
						"size-8 justify-center gap-1.5 p-0 font-medium sm:h-auto sm:w-auto sm:px-2.5 sm:py-0.5",
						badge.className,
					)}
				>
					<Radio className="size-4 sm:size-3.5" aria-hidden />
					<span className="hidden sm:inline">
						{badge.label}
						{suffix}
					</span>
				</Badge>
				<Button
					type="button"
					variant="outline"
					size="sm"
					onClick={isDisconnected ? reconnect : disconnect}
					aria-label={isDisconnected ? "Reconnect live updates" : "Disconnect live updates"}
				>
					{isDisconnected ? (
						<>
							<RefreshCw className="size-3.5" aria-hidden />
							<span className="hidden sm:inline">Reconnect</span>
						</>
					) : (
						<>
							<WifiOff className="size-3.5" aria-hidden />
							<span className="hidden sm:inline">Disconnect</span>
						</>
					)}
				</Button>
			</div>
		</header>
	);
}
