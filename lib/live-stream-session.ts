import { getAuth } from "./auth";

export const LIVE_SESSION_CHECK_INTERVAL_MS = 20_000;

// Capture headers at connection time; timer callbacks have no Next.js request context.
export function watchLiveSession(headers: Headers, onUnauthorized: () => void) {
	let stopped = false;
	let checking = false;
	const timer = setInterval(async () => {
		if (stopped || checking) return;
		checking = true;
		try {
			const session = await getAuth().api.getSession({
				headers,
				query: { disableCookieCache: true, disableRefresh: true },
			});
			if (!stopped && !session) {
				stop();
				onUnauthorized();
			}
		} catch (error) {
			// Fail closed when session validity cannot be established.
			if (!stopped) {
				console.error("Live session validation failed:", error);
				stop();
				onUnauthorized();
			}
		} finally {
			checking = false;
		}
	}, LIVE_SESSION_CHECK_INTERVAL_MS);

	function stop() {
		stopped = true;
		clearInterval(timer);
	}
	return stop;
}
