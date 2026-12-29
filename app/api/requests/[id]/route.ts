import { getRequestById } from "@/lib/db/request-queries";
import { requestIdSchema } from "@/lib/requests";
import { getCurrentSession } from "@/lib/session";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(
	_request: Request,
	context: { params: Promise<{ id: string }> },
) {
	if (!(await getCurrentSession())) {
		return Response.json({ error: "Sign in to continue." }, { status: 401, headers });
	}

	const parsed = requestIdSchema.safeParse((await context.params).id);
	if (!parsed.success) {
		return Response.json({ error: "Invalid request ID." }, { status: 400, headers });
	}

	const details = getRequestById(parsed.data);
	if (!details) {
		return Response.json({ error: "Request not found." }, { status: 404, headers });
	}

	return Response.json(details, { headers });
}
