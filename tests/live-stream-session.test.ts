import { afterEach, expect, it, vi } from "vitest";
import { getAuth } from "@/lib/auth";
import { LIVE_SESSION_CHECK_INTERVAL_MS, watchLiveSession } from "@/lib/live-stream-session";

vi.mock("@/lib/auth", () => ({ getAuth: vi.fn() }));
const getSession = vi.fn();

afterEach(() => {
	vi.useRealTimers();
	vi.resetAllMocks();
});

function setup() {
	vi.useFakeTimers();
	vi.mocked(getAuth).mockReturnValue({ api: { getSession } } as unknown as ReturnType<typeof getAuth>);
	const unauthorized = vi.fn();
	const headers = new Headers({ cookie: "test-session" });
	const stop = watchLiveSession(headers, unauthorized);
	return { stop, unauthorized, headers };
}

it("revalidates the database session and stops after expiry or revocation", async () => {
	const { unauthorized, headers } = setup();
	getSession.mockResolvedValueOnce({ user: { id: "viewer" } }).mockResolvedValue(null);
	await vi.advanceTimersByTimeAsync(LIVE_SESSION_CHECK_INTERVAL_MS);
	expect(unauthorized).not.toHaveBeenCalled();
	expect(getSession).toHaveBeenCalledWith({ headers, query: { disableCookieCache: true, disableRefresh: true } });
	await vi.advanceTimersByTimeAsync(LIVE_SESSION_CHECK_INTERVAL_MS * 3);
	expect(unauthorized).toHaveBeenCalledTimes(1);
	expect(getSession).toHaveBeenCalledTimes(2);
});

it("cleans up the timer and ignores a validation finishing after disconnect", async () => {
	const { stop, unauthorized } = setup();
	let finish!: (session: null) => void;
	getSession.mockReturnValue(new Promise(resolve => { finish = resolve; }));
	await vi.advanceTimersByTimeAsync(LIVE_SESSION_CHECK_INTERVAL_MS);
	stop();
	finish(null);
	await vi.advanceTimersByTimeAsync(LIVE_SESSION_CHECK_INTERVAL_MS * 2);
	expect(unauthorized).not.toHaveBeenCalled();
	expect(getSession).toHaveBeenCalledTimes(1);
});
