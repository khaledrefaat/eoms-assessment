import type { IncomingMessage } from "node:http";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAuth } from "@/lib/auth";
import {
	createLiveEventTracker,
	type ProviderLiveEvent,
	type RequestLiveEvent,
	resetLiveEventTracker,
	shouldAcceptLiveEvent,
} from "@/lib/live-events";
import { authorizeWebSocketUpgrade } from "@/lib/live-ws-auth";

vi.mock("@/lib/auth", () => ({
	getAuth: vi.fn(),
}));

const mockedGetAuth = vi.mocked(getAuth);

function makeProviderEvent(
	overrides: Partial<ProviderLiveEvent> = {},
): ProviderLiveEvent {
	return {
		eventId: "evt-1-PRO-1",
		sequence: 1,
		timestamp: "2026-12-29T01:00:00.000Z",
		entityType: "provider",
		entityId: "PRO-1",
		payload: {
			status: "en_route",
			latitude: 37.78,
			longitude: -122.41,
			locationUpdatedAt: "2026-12-29T01:00:00.000Z",
			assignedRequest: null,
		},
		...overrides,
	};
}

function makeRequestEvent(
	overrides: Partial<RequestLiveEvent> = {},
): RequestLiveEvent {
	return {
		eventId: "evt-1-REQ-1002",
		sequence: 1,
		timestamp: "2026-12-29T01:00:00.000Z",
		entityType: "request",
		entityId: "REQ-1002",
		payload: {
			status: "accepted",
			providerId: "PRO-1",
			providerName: "Marcus Vance",
			updatedAt: "2026-12-29T01:00:00.000Z",
		},
		...overrides,
	};
}

describe("Live event tracker resilience", () => {
	it("tracks entity watermarks independently across providers and requests", () => {
		const tracker = createLiveEventTracker();

		expect(
			shouldAcceptLiveEvent(
				tracker,
				makeProviderEvent({
					eventId: "evt-10-PRO-1",
					sequence: 10,
					timestamp: "2026-12-29T01:00:10.000Z",
				}),
			),
		).toBe(true);

		// Different entity with an earlier sequence is still accepted
		expect(
			shouldAcceptLiveEvent(
				tracker,
				makeProviderEvent({
					eventId: "evt-5-PRO-2",
					entityId: "PRO-2",
					sequence: 5,
					timestamp: "2026-12-29T01:00:05.000Z",
				}),
			),
		).toBe(true);

		// Request entity with same sequence is tracked independently
		expect(
			shouldAcceptLiveEvent(
				tracker,
				makeRequestEvent({
					eventId: "evt-5-REQ-1002",
					sequence: 5,
					timestamp: "2026-12-29T01:00:05.000Z",
				}),
			),
		).toBe(true);

		// Duplicate request event is rejected
		expect(
			shouldAcceptLiveEvent(
				tracker,
				makeRequestEvent({
					eventId: "evt-5-REQ-1002",
					sequence: 5,
					timestamp: "2026-12-29T01:00:05.000Z",
				}),
			),
		).toBe(false);
	});

	it("accepts fresh events after resetLiveEventTracker on reconnect", () => {
		const tracker = createLiveEventTracker();

		expect(
			shouldAcceptLiveEvent(
				tracker,
				makeProviderEvent({
					eventId: "evt-10-PRO-1",
					sequence: 10,
					timestamp: "2026-12-29T01:00:10.000Z",
				}),
			),
		).toBe(true);

		resetLiveEventTracker(tracker);

		expect(
			shouldAcceptLiveEvent(
				tracker,
				makeProviderEvent({
					eventId: "evt-1-PRO-1",
					sequence: 1,
					timestamp: "2026-12-29T01:00:01.000Z",
				}),
			),
		).toBe(true);
	});

	it("keeps sequence protection intact when seenEventIds evicts oldest IDs", () => {
		const tracker = createLiveEventTracker(2);

		expect(
			shouldAcceptLiveEvent(
				tracker,
				makeProviderEvent({
					eventId: "evt-1",
					sequence: 1,
					timestamp: "2026-12-29T01:00:01.000Z",
				}),
			),
		).toBe(true);
		expect(
			shouldAcceptLiveEvent(
				tracker,
				makeProviderEvent({
					eventId: "evt-2",
					sequence: 2,
					timestamp: "2026-12-29T01:00:02.000Z",
				}),
			),
		).toBe(true);
		expect(
			shouldAcceptLiveEvent(
				tracker,
				makeProviderEvent({
					eventId: "evt-3",
					sequence: 3,
					timestamp: "2026-12-29T01:00:03.000Z",
				}),
			),
		).toBe(true);

		// evt-1 was evicted from seenEventIds, yet sequence watermark still rejects it
		expect(
			shouldAcceptLiveEvent(
				tracker,
				makeProviderEvent({
					eventId: "evt-1",
					sequence: 1,
					timestamp: "2026-12-29T01:00:01.000Z",
				}),
			),
		).toBe(false);
	});
});

describe("authorizeWebSocketUpgrade", () => {
	const getSessionMock = vi.fn();

	beforeEach(() => {
		process.env.BETTER_AUTH_URL = "http://localhost:3000";
		getSessionMock.mockReset();
		mockedGetAuth.mockReturnValue({
			api: { getSession: getSessionMock },
		} as unknown as ReturnType<typeof getAuth>);
	});

	it("rejects untrusted or missing origins with 403", async () => {
		const badOrigin = {
			url: "/api/live/ws",
			headers: { origin: "https://evil.example" },
		} as unknown as IncomingMessage;

		const result = await authorizeWebSocketUpgrade(
			badOrigin,
			"http://localhost:3000",
		);
		expect(result).toEqual({
			ok: false,
			status: 403,
			reason: "Invalid request origin.",
		});
		expect(getSessionMock).not.toHaveBeenCalled();
	});

	it("rejects unauthenticated sockets with 401", async () => {
		getSessionMock.mockResolvedValue(null);

		const unauthenticated = {
			url: "/api/live/ws",
			headers: { origin: "http://localhost:3000" },
		} as unknown as IncomingMessage;

		const result = await authorizeWebSocketUpgrade(
			unauthenticated,
			"http://localhost:3000",
		);
		expect(result).toEqual({
			ok: false,
			status: 401,
			reason: "Sign in to continue.",
		});
	});

	it("accepts trusted origin with valid Better Auth session", async () => {
		getSessionMock.mockResolvedValue({
			user: { id: "demo-viewer", role: "viewer" },
		});

		const valid = {
			url: "/api/live/ws",
			headers: {
				origin: "http://localhost:3000",
				cookie: "better-auth.session_token=test-token",
			},
		} as unknown as IncomingMessage;

		const result = await authorizeWebSocketUpgrade(
			valid,
			"http://localhost:3000",
		);
		expect(result).toEqual({
			ok: true,
			userId: "demo-viewer",
			role: "viewer",
		});
	});
});
