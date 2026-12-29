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

export function createLiveTransport(handlers: TransportHandlers) {
	let hadConnected = false;
	let wsEverOpened = false;
	let preferSse = false;
	let manualDisconnect = false;
	let destroyed = false;
	let retryDelayMs = INITIAL_RETRY_MS;
	let retryTimer: number | null = null;
	let cleanupActive: (() => void) | null = null;

	function clearActive() {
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
			if (!manualDisconnect && !destroyed) {
				connectWebSocket();
			}
		}, delay);
	}

	function connectSse() {
		clearActive();
		handlers.onTransport("sse");
		handlers.onStatus(hadConnected ? "reconnecting" : "connecting");

		const source = new EventSource("/api/live/events");

		const onOpen = () => markConnected("sse");
		const onLive = (message: MessageEvent<string>) => {
			try {
				handlers.onEvent(JSON.parse(message.data));
			} catch {
				// Ignore malformed frames.
			}
		};
		const onError = () => {
			if (manualDisconnect || destroyed) return;
			handlers.onStatus(
				source.readyState === EventSource.CLOSED
					? "disconnected"
					: "reconnecting",
			);
		};

		source.addEventListener("open", onOpen);
		source.addEventListener("ready", onOpen);
		source.addEventListener("live", onLive as EventListener);
		source.addEventListener("error", onError);
		source.addEventListener("unauthorized", unauthorized);

		cleanupActive = () => {
			source.removeEventListener("open", onOpen);
			source.removeEventListener("ready", onOpen);
			source.removeEventListener("live", onLive as EventListener);
			source.removeEventListener("error", onError);
			source.removeEventListener("unauthorized", unauthorized);
			source.close();
		};
	}

	function connectWebSocket() {
		clearActive();
		handlers.onTransport("ws");
		handlers.onStatus(hadConnected ? "reconnecting" : "connecting");

		const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
		const socket = new WebSocket(
			`${protocol}//${window.location.host}/api/live/ws`,
		);
		let openedThisSocket = false;
		let closedByCleanup = false;

		const onOpen = () => {
			window.clearTimeout(connectTimeout);
			openedThisSocket = true;
			wsEverOpened = true;
			preferSse = false;
			markConnected("ws");
		};

		const onMessage = (message: MessageEvent<string>) => {
			let parsed: unknown;
			try {
				parsed = JSON.parse(message.data);
			} catch {
				return;
			}
			if (
				parsed &&
				typeof parsed === "object" &&
				"type" in parsed &&
				parsed.type === "live" &&
				"event" in parsed
			) {
				handlers.onEvent(parsed.event);
			}
		};

		const handleFailure = () => {
			if (!openedThisSocket && !wsEverOpened) {
				preferSse = true;
				connectSse();
				return;
			}
			scheduleWsReconnect();
		};

		const onClose = (event: CloseEvent) => {
			window.clearTimeout(connectTimeout);
			if (closedByCleanup || manualDisconnect || destroyed) return;
			if (event.code === 4401) {
				unauthorized();
				return;
			}
			handleFailure();
		};

		const detach = () => {
			window.clearTimeout(connectTimeout);
			closedByCleanup = true;
			socket.removeEventListener("open", onOpen);
			socket.removeEventListener("message", onMessage);
			socket.removeEventListener("close", onClose);
			if (
				socket.readyState === WebSocket.CONNECTING ||
				socket.readyState === WebSocket.OPEN
			) {
				socket.close();
			}
		};

		const connectTimeout = window.setTimeout(() => {
			if (openedThisSocket || closedByCleanup || manualDisconnect || destroyed) {
				return;
			}
			detach();
			handleFailure();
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
			if (preferSse && !wsEverOpened) {
				connectSse();
				return;
			}
			connectWebSocket();
		},
		destroy() {
			destroyed = true;
			manualDisconnect = true;
			clearActive();
		},
	};
}
