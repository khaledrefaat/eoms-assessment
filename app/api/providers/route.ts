import { listProviders } from "@/lib/db/provider-queries";
import type { ProvidersResponse } from "@/lib/providers";
import { getCurrentSession } from "@/lib/session";

const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
	if (!(await getCurrentSession())) {
		return Response.json(
			{ error: "Sign in to continue." },
			{ status: 401, headers },
		);
	}

	const payload: ProvidersResponse = {
		providers: listProviders(),
		serverTime: new Date().toISOString(),
	};

	return Response.json(payload, { headers });
}
