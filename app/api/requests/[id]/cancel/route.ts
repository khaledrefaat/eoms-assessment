import { cancelPendingRequest } from "@/lib/db/request-queries";
import { getLiveSimulatorHub } from "@/lib/live-simulator-hub";
import { isTrustedOrigin } from "@/lib/origin";
import { requestIdSchema } from "@/lib/requests";
import { getCurrentSession } from "@/lib/session";

const headers = { "Cache-Control": "private, no-store" };

export async function POST(
	request: Request,
	context: { params: Promise<{ id: string }> },
) {
	const session = await getCurrentSession();
	if (!session) {
		return Response.json({ error: "Sign in to continue." }, { status: 401, headers });
	}

	if (!isTrustedOrigin(request)) {
		return Response.json({ error: "Invalid request origin." }, { status: 403, headers });
	}

	if (session.user.role !== "admin") {
		return Response.json(
			{ error: "Only an Operations Admin can cancel pending requests." },
			{ status: 403, headers },
		);
	}

	const parsed = requestIdSchema.safeParse((await context.params).id);
	if (!parsed.success) {
		return Response.json({ error: "Invalid request ID." }, { status: 400, headers });
	}

	const result = cancelPendingRequest(parsed.data);
	if (!result.ok) {
		if (result.reason === "not_found") {
			return Response.json({ error: "Request not found." }, { status: 404, headers });
		}
		return Response.json(
			{
				error: "This request can no longer be cancelled because its status has already changed.",
				request: result.request,
			},
			{ status: 409, headers },
		);
	}

	getLiveSimulatorHub().publishRequest(result.request);
	return Response.json(result.request, { headers });
}
