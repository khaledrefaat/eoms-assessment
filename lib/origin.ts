function parseOrigin(value: string | null): string | null {
	if (!value) return null;
	try {
		const url = new URL(value);
		if (url.protocol !== "http:" && url.protocol !== "https:") return null;
		return url.origin;
	} catch {
		return null;
	}
}

export function isTrustedOrigin(request: Request): boolean {
	const allowedOrigins = new Set<string>();
	const requestOrigin = parseOrigin(request.url);
	if (requestOrigin) allowedOrigins.add(requestOrigin);

	const configuredOrigin = parseOrigin(process.env.BETTER_AUTH_URL ?? null);
	if (configuredOrigin) allowedOrigins.add(configuredOrigin);

	if (allowedOrigins.size === 0) return false;

	const originHeader = request.headers.get("origin");
	if (originHeader !== null) {
		const parsed = parseOrigin(originHeader);
		return parsed !== null && allowedOrigins.has(parsed);
	}

	const refererOrigin = parseOrigin(request.headers.get("referer"));
	return refererOrigin !== null && allowedOrigins.has(refererOrigin);
}
