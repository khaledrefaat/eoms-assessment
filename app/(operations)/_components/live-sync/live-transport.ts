export type LiveConnectionStatus =
	| "connecting"
	| "connected"
	| "reconnecting"
	| "disconnected";

export type LiveTransportKind = "ws" | "sse";

type TransportHandlers = {
	onStatus: (status: LiveConnectionStatus) => void;
	onTransport: (transport: LiveTransportKind) => void;
	onConnected: (isReconnect: boolean) => void;
	onEvent: (raw: unknown) => void;
	onUnauthorized: () => void;
};

const INITIAL_RETRY_MS = 1_000;
const MAX_RETRY_MS = 8_000;
const WS_CONNECT_TIMEOUT_MS = 2_500;
const SESSION_CHECK_TIMEOUT_MS = 2_500;
const MAX_FAILED_WS_RECONNECTS = 2;

export function createLiveTransport(handlers: TransportHandlers) {
	let hadConnected = false;
	let wsEverOpened = false;
	let failedWsReconnects = 0;
	let preferSse = false;
	let manualDisconnect = false;
	let destroyed = false;
	let generation = 0;
	let retryDelayMs = INITIAL_RETRY_MS;
	let retryTimer: number | null = null;
	let cleanupActive: (() => void) | null = null;
	let sessionCheck: AbortController | null = null;

	function isActive(version: number) {
		return version === generation && !manualDisconnect && !destroyed;
	}

	function clearActive() {
		generation += 1;
		sessionCheck?.abort();
		sessionCheck = null;
		if (retryTimer !== null) {
			window.clearTimeout(retryTimer);
			retryTimer = null;
		}
		cleanupActive?.();
		cleanupActive = null;
	}

	function unauthorized() {
		manualDisconnect = true;
		clearActive();
		handlers.onStatus("disconnected");
		handlers.onUnauthorized();
	}

	// Handshake failures hide their HTTP status. Check auth separately so an
	// expired session redirects, while an offline network remains retryable.
	async function checkSession(version: number): Promise<boolean> {
		const controller = new AbortController();
		sessionCheck?.abort();
		sessionCheck = controller;
		const timeout = window.setTimeout(() => controller.abort(), SESSION_CHECK_TIMEOUT_MS);
		try {
			const response = await fetch("/api/auth/get-session?disableCookieCache=true", {
				cache: "no-store",
				signal: controller.signal,
			});
			const expired = response.status === 401 || (response.ok && await response.json() === null);
			if (!isActive(version)) return false;
			if (expired) {
				unauthorized();
				return false;
			}
		} catch {
			// A timeout, network outage or invalid response does not prove expiry.
		} finally {
			window.clearTimeout(timeout);
			if (sessionCheck === controller) sessionCheck = null;
		}
		return isActive(version);
	}

	function markConnected(kind: LiveTransportKind) {
		const isReconnect = hadConnected;
		hadConnected = true;
		retryDelayMs = INITIAL_RETRY_MS;
		handlers.onTransport(kind);
		handlers.onStatus("connected");
		handlers.onConnected(isReconnect);
	}

	function scheduleWsReconnect() {
		handlers.onStatus("reconnecting");
		const delay = retryDelayMs;
		retryDelayMs = Math.min(delay * 2, MAX_RETRY_MS);
		retryTimer = window.setTimeout(() => {
			if (!manualDisconnect && !destroyed) connectWebSocket();
		}, delay);
	}

	function connectSse() {
		clearActive();
		const version = generation;
		handlers.onTransport("sse");
		handlers.onStatus(hadConnected ? "reconnecting" : "connecting");
		const source = new EventSource("/api/live/events");
		let ready = false;

		const onReady = () => {
			if (ready) return;
			ready = true;
			markConnected("sse");
		};
		const onLive = (message: MessageEvent<string>) => {
			try {
				handlers.onEvent(JSON.parse(message.data));
			} catch {
				// Ignore malformed frames.
			}
		};
		const onError = () => {
			if (!isActive(version)) return;
			ready = false;
			handlers.onStatus(source.readyState === EventSource.CLOSED ? "disconnected" : "reconnecting");
			void checkSession(version);
		};

		// The server's ready event is the single readiness signal per connection.
		source.addEventListener("ready", onReady);
		source.addEventListener("live", onLive as EventListener);
		source.addEventListener("error", onError);
		source.addEventListener("unauthorized", unauthorized);
		cleanupActive = () => {
			source.removeEventListener("ready", onReady);
			source.removeEventListener("live", onLive as EventListener);
			source.removeEventListener("error", onError);
			source.removeEventListener("unauthorized", unauthorized);
			source.close();
		};
	}

	function connectWebSocket() {
		clearActive();
		const version = generation;
		handlers.onTransport("ws");
		handlers.onStatus(hadConnected ? "reconnecting" : "connecting");
		const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
		const socket = new WebSocket(`${protocol}//${window.location.host}/api/live/ws`);
		let opened = false;
		let closedByCleanup = false;
		let failureHandled = false;

		const onOpen = () => {
			window.clearTimeout(connectTimeout);
			opened = true;
			wsEverOpened = true;
			failedWsReconnects = 0;
			markConnected("ws");
		};
		const onMessage = (message: MessageEvent<string>) => {
			try {
				const parsed: unknown = JSON.parse(message.data);
				if (parsed && typeof parsed === "object" && "type" in parsed &&
					parsed.type === "live" && "event" in parsed) handlers.onEvent(parsed.event);
			} catch {
				// Ignore malformed frames.
			}
		};
		const handleFailure = async () => {
			if (failureHandled) return;
			failureHandled = true;
			handlers.onStatus("reconnecting");
			if (!await checkSession(version)) return;
			if (!opened) failedWsReconnects += 1;
			if (!wsEverOpened || failedWsReconnects >= MAX_FAILED_WS_RECONNECTS) {
				preferSse = true;
				connectSse();
			} else {
				scheduleWsReconnect();
			}
		};
		const onClose = (event: CloseEvent) => {
			window.clearTimeout(connectTimeout);
			if (closedByCleanup || !isActive(version)) return;
			if (event.code === 4401) unauthorized();
			else void handleFailure();
		};
		const detach = () => {
			window.clearTimeout(connectTimeout);
			closedByCleanup = true;
			socket.removeEventListener("open", onOpen);
			socket.removeEventListener("message", onMessage);
			socket.removeEventListener("close", onClose);
			if (socket.readyState === WebSocket.CONNECTING || socket.readyState === WebSocket.OPEN) socket.close();
		};
		const connectTimeout = window.setTimeout(() => {
			if (opened || closedByCleanup || !isActive(version)) return;
			detach();
			void handleFailure();
		}, WS_CONNECT_TIMEOUT_MS);

		socket.addEventListener("open", onOpen);
		socket.addEventListener("message", onMessage);
		socket.addEventListener("close", onClose);
		cleanupActive = detach;
	}

	return {
		start() {
			manualDisconnect = false;
			connectWebSocket();
		},
		disconnect() {
			manualDisconnect = true;
			clearActive();
			handlers.onStatus("disconnected");
		},
		reconnect() {
			manualDisconnect = false;
			retryDelayMs = INITIAL_RETRY_MS;
			failedWsReconnects = 0;
			if (preferSse) connectSse();
			else connectWebSocket();
		},
		destroy() {
			destroyed = true;
			manualDisconnect = true;
			clearActive();
		},
	};
}
