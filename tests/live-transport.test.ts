import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createLiveTransport } from "@/app/(operations)/_components/live-sync/live-transport";

class FakeSocket extends EventTarget {
	static CONNECTING = 0;
	static OPEN = 1;
	static CLOSED = 3;
	static instances: FakeSocket[] = [];
	readyState = FakeSocket.CONNECTING;
	constructor(readonly url: string) { super(); FakeSocket.instances.push(this); }
	open() { this.readyState = FakeSocket.OPEN; this.dispatchEvent(new Event("open")); }
	fail(code = 1006) {
		this.readyState = FakeSocket.CLOSED;
		this.dispatchEvent(Object.assign(new Event("close"), { code }));
	}
	close() { this.readyState = FakeSocket.CLOSED; }
}

class FakeSource extends EventTarget {
	static CONNECTING = 0;
	static OPEN = 1;
	static CLOSED = 2;
	static instances: FakeSource[] = [];
	readyState = FakeSource.CONNECTING;
	constructor(readonly url: string) { super(); FakeSource.instances.push(this); }
	close() { this.readyState = FakeSource.CLOSED; }
	emit(type: string) { this.dispatchEvent(new Event(type)); }
}

const fetchSession = vi.fn();
const handlers = {
	onStatus: vi.fn(), onTransport: vi.fn(), onConnected: vi.fn(),
	onEvent: vi.fn(), onUnauthorized: vi.fn(),
};
let transport: ReturnType<typeof createLiveTransport>;

beforeEach(() => {
	vi.useFakeTimers();
	vi.clearAllMocks();
	FakeSocket.instances = []; FakeSource.instances = [];
	vi.stubGlobal("window", {
		setTimeout, clearTimeout, location: { protocol: "http:", host: "localhost:3000" },
	});
	vi.stubGlobal("WebSocket", FakeSocket);
	vi.stubGlobal("EventSource", FakeSource);
	vi.stubGlobal("fetch", fetchSession);
	fetchSession.mockReset().mockImplementation(async () => Response.json({ session: { id: "valid" } }));
	transport = createLiveTransport(handlers);
});

afterEach(() => {
	transport.destroy();
	vi.unstubAllGlobals(); vi.useRealTimers();
});

it.each([200, 401])("redirects after an expired-session handshake (HTTP %s)", async status => {
	transport.start(); FakeSocket.instances[0].open(); transport.disconnect();
	fetchSession.mockImplementation(async () => Response.json(null, { status }));
	transport.reconnect(); FakeSocket.instances[1].fail();
	await vi.advanceTimersByTimeAsync(0);
	expect(handlers.onUnauthorized).toHaveBeenCalledTimes(1);
	await vi.advanceTimersByTimeAsync(10_000);
	expect(FakeSocket.instances).toHaveLength(2);
	expect(FakeSource.instances).toHaveLength(0);
});

it("falls back to SSE after two failed reconnects following a successful WebSocket", async () => {
	transport.start(); FakeSocket.instances[0].open(); FakeSocket.instances[0].fail();
	await vi.advanceTimersByTimeAsync(1_000);
	FakeSocket.instances[1].fail();
	await vi.advanceTimersByTimeAsync(2_000);
	FakeSocket.instances[2].fail();
	await vi.advanceTimersByTimeAsync(0);
	expect(FakeSource.instances).toHaveLength(1);
	FakeSource.instances[0].emit("ready");
	expect(handlers.onConnected.mock.calls).toEqual([[false], [true]]);
});

it("announces SSE readiness once and resynchronizes once per reconnect", async () => {
	transport.start(); FakeSocket.instances[0].fail();
	await vi.advanceTimersByTimeAsync(0);
	const source = FakeSource.instances[0];
	source.emit("open"); source.emit("ready"); source.emit("ready");
	expect(handlers.onConnected.mock.calls).toEqual([[false]]);
	source.emit("error"); source.emit("open"); source.emit("ready"); source.emit("ready");
	await vi.advanceTimersByTimeAsync(0);
	expect(handlers.onConnected.mock.calls).toEqual([[false], [true]]);
});

it("checks session expiry when an SSE HTTP connection fails", async () => {
	transport.start(); FakeSocket.instances[0].fail();
	await vi.advanceTimersByTimeAsync(0);
	fetchSession.mockImplementation(async () => Response.json(null));
	FakeSource.instances[0].readyState = FakeSource.CLOSED;
	FakeSource.instances[0].emit("error");
	await vi.advanceTimersByTimeAsync(0);
	expect(handlers.onUnauthorized).toHaveBeenCalledTimes(1);
	expect(FakeSource.instances[0].readyState).toBe(FakeSource.CLOSED);
});

it("keeps network outages retryable without treating them as expired sessions", async () => {
	fetchSession.mockRejectedValue(new TypeError("Offline"));
	transport.start(); FakeSocket.instances[0].open(); FakeSocket.instances[0].fail();
	await vi.advanceTimersByTimeAsync(1_000);
	expect(handlers.onUnauthorized).not.toHaveBeenCalled();
	expect(FakeSocket.instances).toHaveLength(2);
});

it("ignores a delayed auth result after disconnect or a newer connection attempt", async () => {
	let finish!: (response: Response) => void;
	fetchSession.mockReturnValue(new Promise<Response>(resolve => { finish = resolve; }));
	transport.start(); FakeSocket.instances[0].fail();
	transport.disconnect(); transport.reconnect(); FakeSocket.instances[1].open();
	finish(Response.json(null));
	await vi.advanceTimersByTimeAsync(0);
	expect(handlers.onUnauthorized).not.toHaveBeenCalled();
	expect(handlers.onStatus).toHaveBeenLastCalledWith("connected");
});

it("bounds session-check time so an unresponsive HTTP endpoint cannot stall recovery", async () => {
	fetchSession.mockImplementation((_url, options: RequestInit) => new Promise((_resolve, reject) => {
		options.signal?.addEventListener("abort", () => reject(new Error("Aborted")));
	}));
	transport.start(); FakeSocket.instances[0].open(); FakeSocket.instances[0].fail();
	await vi.advanceTimersByTimeAsync(3_500);
	expect(FakeSocket.instances).toHaveLength(2);
	expect(handlers.onUnauthorized).not.toHaveBeenCalled();
});
