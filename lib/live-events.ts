import { z } from "zod";
import type { ProvidersResponse } from "./providers";
import {
	providerStatuses,
	requestStatuses,
} from "./requests";

const assignedRequestSchema = z.object({
	id: z.string().min(1),
	customerName: z.string().min(1),
	status: z.enum(requestStatuses),
});

export const providerLiveEventSchema = z.object({
	eventId: z.string().min(1),
	sequence: z.number().int().positive(),
	timestamp: z.iso.datetime(),
	entityType: z.literal("provider"),
	entityId: z.string().min(1),
	payload: z.object({
		status: z.enum(providerStatuses),
		latitude: z.number().finite(),
		longitude: z.number().finite(),
		locationUpdatedAt: z.iso.datetime(),
		assignedRequest: assignedRequestSchema.nullable(),
	}),
});

export const requestLiveEventSchema = z.object({
	eventId: z.string().min(1),
	sequence: z.number().int().positive(),
	timestamp: z.iso.datetime(),
	entityType: z.literal("request"),
	entityId: z.string().min(1),
	payload: z.object({
		status: z.enum(requestStatuses),
		providerId: z.string().min(1).nullable(),
		providerName: z.string().min(1).nullable(),
		updatedAt: z.iso.datetime(),
	}),
});

export const liveEventSchema = z.discriminatedUnion("entityType", [
	providerLiveEventSchema,
	requestLiveEventSchema,
]);

export type ProviderLiveEvent = z.infer<typeof providerLiveEventSchema>;
export type RequestLiveEvent = z.infer<typeof requestLiveEventSchema>;
export type LiveEvent = z.infer<typeof liveEventSchema>;

type EntityWatermark = {
	lastSequence: number;
	lastTimestampMs: number;
};

export type LiveEventTracker = {
	seenEventIds: Set<string>;
	watermarks: Map<string, EntityWatermark>;
	maxSeenIds: number;
};

const DEFAULT_MAX_SEEN_IDS = 500;

export function createLiveEventTracker(
	maxSeenIds = DEFAULT_MAX_SEEN_IDS,
): LiveEventTracker {
	return {
		seenEventIds: new Set<string>(),
		watermarks: new Map<string, EntityWatermark>(),
		maxSeenIds,
	};
}

export function resetLiveEventTracker(tracker: LiveEventTracker): void {
	tracker.seenEventIds.clear();
	tracker.watermarks.clear();
}

export function shouldAcceptLiveEvent(
	tracker: LiveEventTracker,
	event: LiveEvent,
): boolean {
	if (tracker.seenEventIds.has(event.eventId)) {
		return false;
	}

	const entityKey = `${event.entityType}:${event.entityId}`;
	const eventTimestampMs = Date.parse(event.timestamp);
	if (Number.isNaN(eventTimestampMs)) {
		return false;
	}

	const previous = tracker.watermarks.get(entityKey);
	if (previous) {
		if (event.sequence <= previous.lastSequence) {
			return false;
		}
		if (eventTimestampMs < previous.lastTimestampMs) {
			return false;
		}
	}

	tracker.seenEventIds.add(event.eventId);
	if (tracker.seenEventIds.size > tracker.maxSeenIds) {
		const oldest = tracker.seenEventIds.values().next().value;
		if (oldest !== undefined) {
			tracker.seenEventIds.delete(oldest);
		}
	}

	tracker.watermarks.set(entityKey, {
		lastSequence: event.sequence,
		lastTimestampMs: eventTimestampMs,
	});

	return true;
}

export function applyProviderEvent(
	current: ProvidersResponse,
	event: ProviderLiveEvent,
): ProvidersResponse {
	let matched = false;
	const providers = current.providers.map((provider) => {
		if (provider.id !== event.entityId ||
			Date.parse(provider.locationUpdatedAt) > Date.parse(event.payload.locationUpdatedAt)) return provider;
		matched = true;
		return {
			...provider,
			status: event.payload.status,
			latitude: event.payload.latitude,
			longitude: event.payload.longitude,
			locationUpdatedAt: event.payload.locationUpdatedAt,
			assignedRequest: event.payload.assignedRequest,
		};
	});

	if (!matched) return current;

	return {
		...current,
		providers,
		serverTime: event.timestamp,
	};
}
