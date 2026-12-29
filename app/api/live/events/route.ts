import { getLiveSimulatorHub } from "@/lib/live-simulator-hub";
import { watchLiveSession } from "@/lib/live-stream-session";
import { getCurrentSession } from "@/lib/session";

const KEEPALIVE_INTERVAL_MS = 20_000;
const encoder = new TextEncoder();

export async function GET(request: Request) {
	if (!(await getCurrentSession())) {
		return Response.json(
			{ error: "Sign in to continue." },
			{ status: 401, headers: { "Cache-Control": "private, no-store" } },
		);
	}

	const hub = getLiveSimulatorHub();
	let cleanup: (() => void) | null = null;

	const stream = new ReadableStream<Uint8Array>({
		start(controller) {
			let closed = false;

			const safeEnqueue = (chunk: string) => {
				if (closed) return;
				try {
					controller.enqueue(encoder.encode(chunk));
				} catch {
					teardown();
				}
			};

			const unsubscribe = hub.subscribe((event) => {
				safeEnqueue(`event: live\ndata: ${JSON.stringify(event)}\n\n`);
			});

			const keepalive = setInterval(() => {
				safeEnqueue(": keepalive\n\n");
			}, KEEPALIVE_INTERVAL_MS);

			const stopSessionWatch = watchLiveSession(request.headers, () => {
				safeEnqueue('event: unauthorized\ndata: {}\n\n');
				teardown();
			});

			const teardown = () => {
				if (closed) return;
				closed = true;
				clearInterval(keepalive);
				stopSessionWatch();
				unsubscribe();
				request.signal.removeEventListener("abort", teardown);
				try {
					controller.close();
				} catch {
					// Stream already closed.
				}
			};

			cleanup = teardown;
			request.signal.addEventListener("abort", teardown, { once: true });

			safeEnqueue(
				`event: ready\ndata: ${JSON.stringify({ transport: "sse" })}\n\n`,
			);
		},
		cancel() {
			cleanup?.();
		},
	});

	return new Response(stream, {
		headers: {
			"Content-Type": "text/event-stream; charset=utf-8",
			"Cache-Control": "private, no-cache, no-transform",
			Connection: "keep-alive",
		},
	});
}
