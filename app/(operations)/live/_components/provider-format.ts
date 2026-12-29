import { isProviderLocationStale, type ProviderItem } from "@/lib/providers";
import type { ProviderStatus } from "@/lib/requests";

export type ProviderDisplayState = {
	stale: boolean;
	label: string;
	badgeClass: string;
	markerKind: "en_route" | "available" | "stale" | "offline";
};

const statusConfig: Record<
	ProviderStatus,
	Omit<ProviderDisplayState, "stale">
> = {
	en_route: {
		label: "En route",
		badgeClass: "bg-status-info text-status-info-foreground",
		markerKind: "en_route",
	},
	available: {
		label: "Available",
		badgeClass: "bg-status-success text-status-success-foreground",
		markerKind: "available",
	},
	offline: {
		label: "Offline",
		badgeClass: "bg-status-inactive text-status-inactive-foreground",
		markerKind: "offline",
	},
};

export function getProviderDisplayState(
	provider: Pick<ProviderItem, "status" | "locationUpdatedAt">,
	nowMs: number,
): ProviderDisplayState {
	const stale = isProviderLocationStale(provider.locationUpdatedAt, nowMs);
	if (stale) {
		return {
			stale: true,
			label: "Stale location",
			badgeClass: "bg-status-warning text-status-warning-foreground",
			markerKind: "stale",
		};
	}

	return {
		stale: false,
		...statusConfig[provider.status],
	};
}

export function formatCoordinates(latitude: number, longitude: number): string {
	return `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
}

export function formatRelativeAge(isoTimestamp: string, nowMs: number): string {
	const parsed = Date.parse(isoTimestamp);
	if (Number.isNaN(parsed)) return "Unknown";
	const diffSeconds = Math.max(0, Math.floor((nowMs - parsed) / 1000));
	if (diffSeconds < 5) return "Just now";
	if (diffSeconds < 60) return `${diffSeconds}s ago`;
	const diffMinutes = Math.floor(diffSeconds / 60);
	if (diffMinutes < 60) return `${diffMinutes}m ago`;
	const diffHours = Math.floor(diffMinutes / 60);
	return `${diffHours}h ago`;
}
