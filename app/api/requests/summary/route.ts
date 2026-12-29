import { summarizeRequests } from "@/lib/db/request-queries";
import { summaryRangeSchema } from "@/lib/requests";
import { getCurrentSession } from "@/lib/session";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
	if (!(await getCurrentSession())) {
		return Response.json(
			{ error: "Sign in to continue." },
			{ status: 401, headers },
		);
	}

	const rawRange = new URL(request.url).searchParams.get("range") ?? undefined;
	const parsedRange = summaryRangeSchema.safeParse(rawRange);
	if (!parsedRange.success) {
		return Response.json(
			{ error: "Invalid summary range." },
			{ status: 400, headers },
		);
	}

	return Response.json(summarizeRequests(parsedRange.data), { headers });
}
