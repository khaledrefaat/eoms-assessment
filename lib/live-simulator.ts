import { and, asc, desc, eq, ne, sql } from "drizzle-orm";
import { getDatabase } from "./db/connection";
import { providers, requests } from "./db/schema";
import { demoPendingRequestId } from "./demo";
import type {
	LiveEvent,
	ProviderLiveEvent,
	RequestLiveEvent,
} from "./live-events";
import type { ProviderAssignedRequest } from "./providers";

export const STALE_DEMO_PROVIDER_ID = "PRO-3";

const REQUEST_TRANSITION_CADENCE = 4;
const PROVIDERS_MOVED_PER_TICK = 2;

const WAYPOINT_OFFSETS: readonly [number, number][] = [
	[0.0028, 0.0036],
	[0.0046, 0.0052],
	[0.0034, 0.002],
	[0.0008, 0.0048],
	[-0.0024, 0.0038],
	[-0.0042, 0.001],
	[-0.003, -0.0034],
	[0.0012, -0.004],
];

export type SimulatorState = {
	tick: number;
	sequence: number;
	baseCoords: Map<string, { latitude: number; longitude: number }>;
};

export function createSimulatorState(): SimulatorState {
	return {
		tick: 0,
		sequence: 0,
		baseCoords: new Map(),
	};
}

export function nextSequence(state: SimulatorState): number {
	state.sequence += 1;
	return state.sequence;
}

function findAssignedRequest(
	tx: Pick<ReturnType<typeof getDatabase>, "select">,
	providerId: string,
): ProviderAssignedRequest | null {
	const row = tx
		.select({
			id: requests.id,
			customerName: requests.customerName,
			status: requests.status,
		})
		.from(requests)
		.where(
			and(eq(requests.providerId, providerId), eq(requests.status, "accepted")),
		)
		.orderBy(desc(requests.updatedAt), asc(requests.id))
		.get();

	return row ?? null;
}

function roundCoordinate(value: number): number {
	return Math.round(value * 100_000) / 100_000;
}

export function stepSimulation(
	state: SimulatorState,
	now = new Date(),
): LiveEvent[] {
	const db = getDatabase();
	state.tick += 1;
	const timestamp = now.toISOString();
	const events: LiveEvent[] = [];

	return db.transaction((tx) => {
		const allProviders = tx
			.select()
			.from(providers)
			.orderBy(asc(providers.id))
			.all();

		const activeProviders = allProviders.filter(
			(provider) => provider.id !== STALE_DEMO_PROVIDER_ID,
		);

		if (activeProviders.length > 0) {
			const moveCount = Math.min(
				PROVIDERS_MOVED_PER_TICK,
				activeProviders.length,
			);
			const movedIds = new Set<string>();

			for (let offset = 0; offset < moveCount; offset += 1) {
				const providerIndex =
					((state.tick - 1) * moveCount + offset) % activeProviders.length;
				const provider = activeProviders[providerIndex];
				if (movedIds.has(provider.id)) continue;
				movedIds.add(provider.id);

				let base = state.baseCoords.get(provider.id);
				if (!base) {
					base = {
						latitude: provider.latitude,
						longitude: provider.longitude,
					};
					state.baseCoords.set(provider.id, base);
				}

				const stepNumber = Math.floor(
					((state.tick - 1) * moveCount + offset) / activeProviders.length,
				);
				const [dLat, dLng] =
					WAYPOINT_OFFSETS[
						(stepNumber + providerIndex) % WAYPOINT_OFFSETS.length
					];
				const nextLatitude = roundCoordinate(base.latitude + dLat);
				const nextLongitude = roundCoordinate(base.longitude + dLng);
				const assignedRequest = findAssignedRequest(tx, provider.id);
				const nextStatus = assignedRequest
					? "en_route"
					: stepNumber % 2 === 0
						? "available"
						: "en_route";

				tx.update(providers)
					.set({
						latitude: nextLatitude,
						longitude: nextLongitude,
						status: nextStatus,
						locationUpdatedAt: now,
					})
					.where(eq(providers.id, provider.id))
					.run();

				const seq = nextSequence(state);
				const providerEvent: ProviderLiveEvent = {
					eventId: `evt-${seq}-${provider.id}`,
					sequence: seq,
					timestamp,
					entityType: "provider",
					entityId: provider.id,
					payload: {
						status: nextStatus,
						latitude: nextLatitude,
						longitude: nextLongitude,
						locationUpdatedAt: timestamp,
						assignedRequest,
					},
				};
				events.push(providerEvent);
			}
		}

		// One arrival per accept/complete cycle keeps the live demo active.
		if (state.tick % (REQUEST_TRANSITION_CADENCE * 2) === 0) {
			const { lastNumber } = tx.select({
				lastNumber: sql<number>`coalesce(max(cast(substr(${requests.id}, 5) as integer)), 1000)`,
			}).from(requests).get()!;
			const id = `REQ-${lastNumber + 1}`;
			tx.insert(requests).values({
				id,
				customerName: `Demo Customer ${lastNumber + 1}`,
				status: "pending",
				providerId: null,
				pickupLatitude: 37.77,
				pickupLongitude: -122.43,
				destinationLatitude: 37.79,
				destinationLongitude: -122.40,
				createdAt: now,
				updatedAt: now,
			}).run();
			const seq = nextSequence(state);
			events.push({
				eventId: `evt-${seq}-${id}`,
				sequence: seq,
				timestamp,
				entityType: "request",
				entityId: id,
				payload: {
					status: "pending",
					providerId: null,
					providerName: null,
					updatedAt: timestamp,
				},
			});
		}

		if (state.tick % REQUEST_TRANSITION_CADENCE === 0) {
			const phase = Math.floor(state.tick / REQUEST_TRANSITION_CADENCE);
			const preferAccept = phase % 2 === 1;

			const pendingCandidate = tx
				.select()
				.from(requests)
				.where(
					and(
						eq(requests.status, "pending"),
						ne(requests.id, demoPendingRequestId),
					),
				)
				.orderBy(asc(requests.id))
				.get();

			const acceptedCandidate = tx
				.select()
				.from(requests)
				.where(
					and(
						eq(requests.status, "accepted"),
						ne(requests.id, demoPendingRequestId),
					),
				)
				.orderBy(asc(requests.id))
				.get();

			const shouldAccept =
				(preferAccept && pendingCandidate !== undefined) ||
				(!preferAccept && acceptedCandidate === undefined && pendingCandidate !== undefined);

			if (shouldAccept && pendingCandidate && activeProviders.length > 0) {
				const chosenProvider =
					activeProviders.find((item) => item.status === "available") ??
					activeProviders[phase % activeProviders.length];

				tx.update(requests)
					.set({
						status: "accepted",
						providerId: chosenProvider.id,
						updatedAt: now,
					})
					.where(
						and(
							eq(requests.id, pendingCandidate.id),
							eq(requests.status, "pending"),
						),
					)
					.run();

				tx.update(providers)
					.set({
						status: "en_route",
						locationUpdatedAt: now,
					})
					.where(eq(providers.id, chosenProvider.id))
					.run();

				const reqSeq = nextSequence(state);
				const reqEvent: RequestLiveEvent = {
					eventId: `evt-${reqSeq}-${pendingCandidate.id}`,
					sequence: reqSeq,
					timestamp,
					entityType: "request",
					entityId: pendingCandidate.id,
					payload: {
						status: "accepted",
						providerId: chosenProvider.id,
						providerName: chosenProvider.name,
						updatedAt: timestamp,
					},
				};
				events.push(reqEvent);

				const updatedProvider = tx
					.select()
					.from(providers)
					.where(eq(providers.id, chosenProvider.id))
					.get();
				if (updatedProvider) {
					const provSeq = nextSequence(state);
					events.push({
						eventId: `evt-${provSeq}-${updatedProvider.id}`,
						sequence: provSeq,
						timestamp,
						entityType: "provider",
						entityId: updatedProvider.id,
						payload: {
							status: updatedProvider.status,
							latitude: updatedProvider.latitude,
							longitude: updatedProvider.longitude,
							locationUpdatedAt: updatedProvider.locationUpdatedAt.toISOString(),
							assignedRequest: {
								id: pendingCandidate.id,
								customerName: pendingCandidate.customerName,
								status: "accepted",
							},
						},
					});
				}
			} else if (acceptedCandidate) {
				const assignedProvider = acceptedCandidate.providerId
					? tx
							.select()
							.from(providers)
							.where(eq(providers.id, acceptedCandidate.providerId))
							.get()
					: undefined;

				tx.update(requests)
					.set({
						status: "completed",
						updatedAt: now,
					})
					.where(
						and(
							eq(requests.id, acceptedCandidate.id),
							eq(requests.status, "accepted"),
						),
					)
					.run();

				const reqSeq = nextSequence(state);
				events.push({
					eventId: `evt-${reqSeq}-${acceptedCandidate.id}`,
					sequence: reqSeq,
					timestamp,
					entityType: "request",
					entityId: acceptedCandidate.id,
					payload: {
						status: "completed",
						providerId: assignedProvider?.id ?? null,
						providerName: assignedProvider?.name ?? null,
						updatedAt: timestamp,
					},
				});

				if (
					assignedProvider &&
					assignedProvider.id !== STALE_DEMO_PROVIDER_ID
				) {
					const remainingAssigned = findAssignedRequest(
						tx,
						assignedProvider.id,
					);
					const nextProviderStatus = remainingAssigned
						? "en_route"
						: "available";

					tx.update(providers)
						.set({
							status: nextProviderStatus,
							locationUpdatedAt: now,
						})
						.where(eq(providers.id, assignedProvider.id))
						.run();

					const provSeq = nextSequence(state);
					events.push({
						eventId: `evt-${provSeq}-${assignedProvider.id}`,
						sequence: provSeq,
						timestamp,
						entityType: "provider",
						entityId: assignedProvider.id,
						payload: {
							status: nextProviderStatus,
							latitude: assignedProvider.latitude,
							longitude: assignedProvider.longitude,
							locationUpdatedAt: timestamp,
							assignedRequest: remainingAssigned,
						},
					});
				}
			}
		}

		return events;
	});
}
