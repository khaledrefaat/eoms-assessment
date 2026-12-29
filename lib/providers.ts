import type { ProviderStatus, RequestStatus } from "./requests";

export const STALE_LOCATION_THRESHOLD_MS = 5 * 60_000;

export type ProviderAssignedRequest = {
	id: string;
	customerName: string;
	status: RequestStatus;
};

export type ProviderItem = {
	id: string;
	name: string;
	status: ProviderStatus;
	latitude: number;
	longitude: number;
	locationUpdatedAt: string;
	assignedRequest: ProviderAssignedRequest | null;
};

export type ProvidersResponse = {
	providers: ProviderItem[];
	serverTime: string;
};

export function isProviderLocationStale(
	locationUpdatedAt: string,
	nowMs = Date.now(),
): boolean {
	const updatedMs = Date.parse(locationUpdatedAt);
	if (Number.isNaN(updatedMs)) return true;
	return nowMs - updatedMs > STALE_LOCATION_THRESHOLD_MS;
}

// Keep live telemetry when a slower API snapshot finishes after a newer event.
export function mergeProviderSnapshots(
	current: ProvidersResponse | undefined,
	incoming: ProvidersResponse,
): ProvidersResponse {
	if (!current) return incoming;
	const previous = new Map(current.providers.map(provider => [provider.id, provider]));
	return {
		...incoming,
		providers: incoming.providers.map(provider => {
			const cached = previous.get(provider.id);
			return cached && Date.parse(cached.locationUpdatedAt) > Date.parse(provider.locationUpdatedAt)
				? cached : provider;
		}),
		serverTime: Date.parse(current.serverTime) > Date.parse(incoming.serverTime)
			? current.serverTime : incoming.serverTime,
	};
}
