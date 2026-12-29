import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { createLiveCacheUpdater } from "@/app/(operations)/_components/live-sync/apply-live-cache";
import { mergeProviderSnapshots, type ProvidersResponse } from "@/lib/providers";
import type { RequestPage, RequestDetails } from "@/lib/requests";

it("refetches authoritative request/provider details and rejects stale events", async () => {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
	const key = ["requests", "detail", "REQ-1002"];
	const initial: RequestDetails = {
		id: "REQ-1002", customerName: "Demo Customer", status: "accepted",
		provider: { id: "PRO-1", name: "Marcus Vance", status: "en_route" },
		pickup: { latitude: 37.77, longitude: -122.43 },
		destination: { latitude: 37.79, longitude: -122.40 },
		createdAt: "2026-12-29T00:00:00.000Z", updatedAt: "2026-12-29T00:01:00.000Z",
	};
	client.setQueryData(key, initial);
	const authoritative: RequestDetails = {
		...initial, status: "completed", provider: { ...initial.provider!, status: "offline" },
	};
	const queryFn = vi.fn().mockResolvedValue(authoritative);
	const observer = new QueryObserver(client, { queryKey: key, queryFn });
	const unsubscribe = observer.subscribe(() => {});
	try {
		const cache = createLiveCacheUpdater(client);
		const requestEvent = {
			eventId: "request-10", sequence: 10, timestamp: "2026-12-29T00:02:00.000Z",
			entityType: "request", entityId: "REQ-1002",
			payload: { status: "completed", providerId: "PRO-1", providerName: "Marcus Vance", updatedAt: "2026-12-29T00:02:00.000Z" },
		};
		cache.applyRawEvent(requestEvent);
		await vi.waitFor(() => expect(client.getQueryData(key)).toEqual(authoritative));
		expect(queryFn).toHaveBeenCalledTimes(1);
		cache.applyRawEvent(requestEvent);
		cache.applyRawEvent({ ...requestEvent, eventId: "older", sequence: 9 });
		expect(queryFn).toHaveBeenCalledTimes(1);

		const providerChanged: RequestDetails = {
			...authoritative, provider: { ...authoritative.provider!, status: "en_route" },
		};
		queryFn.mockResolvedValue(providerChanged);
		cache.applyRawEvent({
			eventId: "provider-11", sequence: 11, timestamp: "2026-12-29T00:03:00.000Z",
			entityType: "provider", entityId: "PRO-1",
			payload: {
				status: "en_route", latitude: 37.78, longitude: -122.41,
				locationUpdatedAt: "2026-12-29T00:03:00.000Z", assignedRequest: null,
			},
		});
		await vi.waitFor(() => expect(client.getQueryData(key)).toEqual(providerChanged));
		expect(queryFn).toHaveBeenCalledTimes(2);
	} finally {
		unsubscribe();
		client.clear();
	}
});

it("preserves newer provider telemetry when a delayed API snapshot arrives", async () => {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
	client.setQueryDefaults(["providers"], {
		structuralSharing: (current, incoming) => mergeProviderSnapshots(
			current as ProvidersResponse | undefined, incoming as ProvidersResponse,
		),
	});
	const snapshot: ProvidersResponse = {
		serverTime: "2026-12-29T00:00:00.000Z",
		providers: [{ id: "PRO-1", name: "Test Provider", status: "available", latitude: 1, longitude: 1,
			locationUpdatedAt: "2026-12-29T00:00:00.000Z", assignedRequest: null }],
	};
	client.setQueryData(["providers"], snapshot);
	let finishSnapshot!: (data: ProvidersResponse) => void;
	const observer = new QueryObserver(client, {
		queryKey: ["providers"],
		queryFn: () => new Promise<ProvidersResponse>(resolve => { finishSnapshot = resolve; }),
	});
	const unsubscribe = observer.subscribe(() => {});
	try {
		const pending = observer.refetch();
		const cache = createLiveCacheUpdater(client);
		const event = {
			eventId: "new-telemetry", sequence: 10, timestamp: "2026-12-29T00:01:00.000Z",
			entityType: "provider", entityId: "PRO-1",
			payload: { status: "en_route", latitude: 2, longitude: 2,
				locationUpdatedAt: "2026-12-29T00:01:00.000Z", assignedRequest: null },
		};
		cache.applyRawEvent(event);
		finishSnapshot(snapshot);
		await pending;
		expect(client.getQueryData<ProvidersResponse>(["providers"])?.providers[0].latitude).toBe(2);
		cache.resyncAll();
		const resync = observer.refetch({ cancelRefetch: false });
		finishSnapshot(snapshot);
		await resync;
		// A replay after reconnect must also respect the newer API/cache timestamp.
		cache.applyRawEvent({ ...event, eventId: "older-replay", sequence: 1,
			payload: { ...event.payload, latitude: 0, locationUpdatedAt: snapshot.providers[0].locationUpdatedAt } });
		expect(client.getQueryData<ProvidersResponse>(["providers"])?.providers[0].latitude).toBe(2);
	} finally {
		unsubscribe(); client.clear();
	}
});

it("keeps a filtered page intact until SQLite returns its new membership", async () => {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
	const key = ["requests", "list", { status: "pending" }];
	const initial: RequestPage = {
		rows: [{ id: "REQ-1002", customerName: "Test", providerName: null, status: "pending",
			createdAt: "2026-12-29T00:00:00.000Z", updatedAt: "2026-12-29T00:00:00.000Z" }],
		page: 1, pageSize: 5, total: 1,
	};
	client.setQueryData(key, initial);
	let finishPage!: (page: RequestPage) => void;
	const observer = new QueryObserver(client, { queryKey: key,
		queryFn: () => new Promise<RequestPage>(resolve => { finishPage = resolve; }) });
	const unsubscribe = observer.subscribe(() => {});
	try {
		createLiveCacheUpdater(client).applyRawEvent({
			eventId: "completed", sequence: 1, timestamp: "2026-12-29T00:02:00.000Z",
			entityType: "request", entityId: "REQ-1002",
			payload: { status: "completed", providerId: null, providerName: null, updatedAt: "2026-12-29T00:02:00.000Z" },
		});
		expect(client.getQueryData(key)).toEqual(initial);
		finishPage({ ...initial, rows: [], total: 0 });
		await vi.waitFor(() => expect(client.getQueryData<RequestPage>(key)?.rows).toEqual([]));
	} finally {
		unsubscribe(); client.clear();
	}
});
