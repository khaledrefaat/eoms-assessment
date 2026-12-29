import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ProviderItem } from "@/lib/providers";
import { formatCoordinates, formatRelativeAge, getProviderDisplayState } from "../provider-format";

export function SelectedProviderCard({ provider, nowMs, onClose }: {
	provider: ProviderItem;
	nowMs: number;
	onClose: () => void;
}) {
	const display = getProviderDisplayState(provider, nowMs);
	return (
		<div
			role="region"
			aria-label={`Selected provider ${provider.name}`}
			className="absolute top-4 left-4 z-[400] w-72 max-w-[calc(100%-5rem)] rounded-lg border bg-card/95 p-3.5 shadow-md backdrop-blur-xs"
		>
			<div className="flex items-start justify-between gap-2">
				<div className="min-w-0">
					<p className="truncate text-sm font-semibold text-foreground">
						{provider.name}
					</p>
					<p className="font-mono text-xs text-muted-foreground">
						{provider.id}
					</p>
				</div>
				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					aria-label="Close provider details"
					onClick={onClose}
				>
					<X className="size-4" aria-hidden />
				</Button>
			</div>

			<div className="mt-2 flex items-center gap-2">
				<Badge className={display.badgeClass}>
					{display.label}
				</Badge>
			</div>

			<div className="mt-2.5 grid gap-1 text-xs text-muted-foreground">
				<p>
					{provider.assignedRequest ? (
						<>
							Assigned:{" "}
							<span className="font-mono text-foreground">
								{provider.assignedRequest.id}
							</span>{" "}
							&middot; {provider.assignedRequest.customerName}
						</>
					) : (
						"No active assigned request"
					)}
				</p>
				<p className="font-mono">
					{formatCoordinates(
						provider.latitude,
						provider.longitude,
					)}{" "}
					&middot;{" "}
					{display.stale && "Stale location · "}
					{formatRelativeAge(provider.locationUpdatedAt, nowMs)}
				</p>
			</div>
		</div>
	);
}
