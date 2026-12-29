import type { IncomingMessage } from "node:http";
import { getAuth } from "./auth";
import { isTrustedOrigin } from "./origin";

export type WsAuthResult =
	| { ok: true; userId: string; role: string }
	| { ok: false; status: 401 | 403; reason: string };

export function buildHeaders(incoming: IncomingMessage): Headers {
	const headers = new Headers();
	for (const [key, value] of Object.entries(incoming.headers)) {
		if (Array.isArray(value)) {
			for (const entry of value) headers.append(key, entry);
		} else if (typeof value === "string") {
			headers.set(key, value);
		}
	}
	return headers;
}

export async function authorizeWebSocketUpgrade(
	incoming: IncomingMessage,
	baseUrl: string,
): Promise<WsAuthResult> {
	const headers = buildHeaders(incoming);
	const requestUrl = new URL(incoming.url ?? "/api/live/ws", baseUrl);
	const checkRequest = new Request(requestUrl, {
		method: "GET",
		headers,
	});

	if (!isTrustedOrigin(checkRequest)) {
		return { ok: false, status: 403, reason: "Invalid request origin." };
	}

	const session = await getAuth().api.getSession({ headers });
	if (!session) {
		return { ok: false, status: 401, reason: "Sign in to continue." };
	}

	return {
		ok: true,
		userId: session.user.id,
		role: session.user.role,
	};
}
