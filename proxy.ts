import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

// this check here is intentionally simple, to prevent skeleton flash for unauthenticated users
export function proxy(request: NextRequest) {
	if (!getSessionCookie(request)) {
		return NextResponse.redirect(new URL("/sign-in", request.url));
	}

	return NextResponse.next();
}

export const config = {
	matcher: ["/dashboard/:path*", "/live/:path*"],
};
