import { createServer } from "node:http";
import next from "next";
import { WebSocketServer } from "ws";
import { getLiveSimulatorHub } from "./lib/live-simulator-hub";
import { watchLiveSession } from "./lib/live-stream-session";
import { authorizeWebSocketUpgrade, buildHeaders } from "./lib/live-ws-auth";

const dev = process.env.NODE_ENV !== "production";
const port = Number.parseInt(process.env.PORT ?? "3000", 10);
const hostname = process.env.HOSTNAME ?? "localhost";
const baseUrl = process.env.BETTER_AUTH_URL ?? `http://${hostname}:${port}`;

const WS_PATH = "/api/live/ws";
const HEARTBEAT_INTERVAL_MS = 20_000;

async function main() {
	const app = next({ dev, hostname, port });
	await app.prepare();

	const handle = app.getRequestHandler();
	const nextUpgradeHandler = app.getUpgradeHandler();
	const wss = new WebSocketServer({ noServer: true });
	const hub = getLiveSimulatorHub();

	wss.on("connection", (ws, request) => {
		const sendJson = (payload: unknown) => {
			if (ws.readyState !== ws.OPEN) return;
			try {
				ws.send(JSON.stringify(payload));
			} catch {
				ws.terminate();
			}
		};

		sendJson({ type: "ready", transport: "ws" });

		const unsubscribe = hub.subscribe((event) => {
			sendJson({ type: "live", event });
		});

		const heartbeat = setInterval(() => {
			if (ws.readyState === ws.OPEN) {
				ws.ping();
			}
		}, HEARTBEAT_INTERVAL_MS);

		const stopSessionWatch = watchLiveSession(buildHeaders(request), () => {
			cleanup();
			ws.close(4401, "Session expired. Sign in again.");
		});

		let cleanedUp = false;
		const cleanup = () => {
			if (cleanedUp) return;
			cleanedUp = true;
			clearInterval(heartbeat);
			stopSessionWatch();
			unsubscribe();
		};

		ws.on("close", cleanup);
		ws.on("error", cleanup);
	});

	const server = createServer((req, res) => {
		void handle(req, res);
	});

	server.on("upgrade", (req, socket, head) => {
		const pathname = new URL(req.url ?? "/", baseUrl).pathname;
		if (pathname !== WS_PATH) {
			void nextUpgradeHandler(req, socket, head);
			return;
		}

		void authorizeWebSocketUpgrade(req, baseUrl)
			.then((result) => {
				if (!result.ok) {
					const statusText =
						result.status === 401 ? "Unauthorized" : "Forbidden";
					socket.write(
						`HTTP/1.1 ${result.status} ${statusText}\r\nConnection: close\r\n\r\n`,
					);
					socket.destroy();
					return;
				}

				wss.handleUpgrade(req, socket, head, (ws) => {
					wss.emit("connection", ws, req);
				});
			})
			.catch((error) => {
				console.error("WebSocket upgrade failed:", error);
				socket.write(
					"HTTP/1.1 500 Internal Server Error\r\nConnection: close\r\n\r\n",
				);
				socket.destroy();
			});
	});

	const onListen = () => {
		console.log(`MetroDispatch ready on http://${hostname}:${port}`);
	};

	if (process.env.HOSTNAME) {
		server.listen(port, process.env.HOSTNAME, onListen);
	} else {
		server.listen(port, onListen);
	}
}

main().catch((error) => {
	console.error("Failed to start MetroDispatch server:", error);
	process.exit(1);
});
