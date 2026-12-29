"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useRef,
	useState,
} from "react";
import { createLiveCacheUpdater } from "./apply-live-cache";
import {
	createLiveTransport,
	type LiveConnectionStatus,
	type LiveTransportKind,
} from "./live-transport";

export type { LiveConnectionStatus, LiveTransportKind };

export type LiveConnectionState = {
	status: LiveConnectionStatus;
	transport: LiveTransportKind;
	disconnect: () => void;
	reconnect: () => void;
};

const LiveConnectionContext = createContext<LiveConnectionState>({
	status: "disconnected",
	transport: "ws",
	disconnect: () => {},
	reconnect: () => {},
});

export function useLiveConnection() {
	return useContext(LiveConnectionContext);
}

export function LiveSyncProvider({ children }: { children: ReactNode }) {
	const queryClient = useQueryClient();
	const [status, setStatus] = useState<LiveConnectionStatus>("connecting");
	const [transport, setTransport] = useState<LiveTransportKind>("ws");
	const controllerRef = useRef<ReturnType<typeof createLiveTransport> | null>(
		null,
	);

	useEffect(() => {
		const cache = createLiveCacheUpdater(queryClient);
		const controller = createLiveTransport({
			onStatus: setStatus,
			onTransport: setTransport,
			onConnected: (isReconnect) => {
				if (isReconnect) cache.resyncAll();
			},
			onEvent: cache.applyRawEvent,
			onUnauthorized: () => window.location.replace("/sign-in"),
		});
		controllerRef.current = controller;

		const timer = window.setTimeout(() => {
			controller.start();
		}, 0);

		return () => {
			window.clearTimeout(timer);
			controller.destroy();
			controllerRef.current = null;
		};
	}, [queryClient]);

	const disconnect = useCallback(() => {
		controllerRef.current?.disconnect();
	}, []);

	const reconnect = useCallback(() => {
		controllerRef.current?.reconnect();
	}, []);

	return (
		<LiveConnectionContext.Provider
			value={{ status, transport, disconnect, reconnect }}
		>
			{children}
		</LiveConnectionContext.Provider>
	);
}
