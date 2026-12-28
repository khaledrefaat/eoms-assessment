import { parseSetCookieHeader, toCookieOptions } from "better-auth/cookies";
import { cookies, headers } from "next/headers";
import { getAuth } from "./auth";

export async function postAuth(
	path: "/sign-in/email" | "/sign-out",
	body?: { email: string; password: string },
) {
	const auth = getAuth();
	const requestHeaders = new Headers(await headers());
	requestHeaders.set("content-type", "application/json");
	requestHeaders.delete("content-length");

	// Keep this on Better Auth's HTTP handler so its origin and rate-limit checks run.
	const url = new URL(`/api/auth${path}`, auth.options.baseURL);
	const response = await auth.handler(
		new Request(url, {
			method: "POST",
			headers: requestHeaders,
			body: JSON.stringify(body ?? {}),
		}),
	);

	if (response.ok) {
		const cookieStore = await cookies();
		const sessionCookies = parseSetCookieHeader(response.headers.get("set-cookie") ?? "");
		for (const [name, cookie] of sessionCookies) {
			cookieStore.set(name, cookie.value, toCookieOptions(cookie));
		}
	}

	return response;
}
