import type { RequestDetails } from "./requests";
import type { LiveEvent } from "./live-events";
import {
	createSimulatorState,
	nextSequence,
	type SimulatorState,
	stepSimulation,
} from "./live-simulator";

export type LiveEventListener = (event: LiveEvent) => void;

const DEFAULT_TICK_INTERVAL_MS = 2_000;
const MIN_TICK_INTERVAL_MS = 250;

function resolveTickIntervalMs(): number {
	const raw = process.env.LIVE_SIMULATOR_INTERVAL_MS;
	if (!raw) return DEFAULT_TICK_INTERVAL_MS;
	const parsed = Number.parseInt(raw, 10);
	if (!Number.isFinite(parsed) || parsed < MIN_TICK_INTERVAL_MS) {
		return DEFAULT_TICK_INTERVAL_MS;
	}
	return parsed;
}

class LiveSimulatorHub {
	private listeners = new Set<LiveEventListener>();
	private state: SimulatorState = createSimulatorState();
	private timer: ReturnType<typeof setInterval> | null = null;

	subscribe(listener: LiveEventListener): () => void {
		this.listeners.add(listener);
		this.ensureRunning();

		return () => {
			this.listeners.delete(listener);
			if (this.listeners.size === 0) {
				this.stop();
			}
		};
	}

	stepNow(now = new Date()): LiveEvent[] {
		const events = stepSimulation(this.state, now);
		for (const event of events) this.broadcast(event);
		return events;
	}

	publishRequest(request: RequestDetails): LiveEvent {
		const sequence = nextSequence(this.state);
		const event: LiveEvent = {
			eventId: `evt-${sequence}-${request.id}`,
			sequence,
			timestamp: request.updatedAt,
			entityType: "request",
			entityId: request.id,
			payload: {
				status: request.status,
				providerId: request.provider?.id ?? null,
				providerName: request.provider?.name ?? null,
				updatedAt: request.updatedAt,
			},
		};
		this.broadcast(event);
		return event;
	}

	private broadcast(event: LiveEvent): void {
		for (const listener of this.listeners) {
			try {
				listener(event);
			} catch (error) {
				console.error("Live subscriber failed:", error);
			}
		}
	}

	private ensureRunning(): void {
		if (this.timer !== null) return;
		const intervalMs = resolveTickIntervalMs();
		this.timer = setInterval(() => {
			try {
				this.stepNow();
			} catch (error) {
				console.error("Live simulator tick failed:", error);
			}
		}, intervalMs);
	}

	private stop(): void {
		if (this.timer === null) return;
		clearInterval(this.timer);
		this.timer = null;
	}
}

const globalForLiveHub = globalThis as typeof globalThis & {
	__metroDispatchLiveHub?: LiveSimulatorHub;
};

export function getLiveSimulatorHub(): LiveSimulatorHub {
	if (!globalForLiveHub.__metroDispatchLiveHub) {
		globalForLiveHub.__metroDispatchLiveHub = new LiveSimulatorHub();
	}
	return globalForLiveHub.__metroDispatchLiveHub;
}
