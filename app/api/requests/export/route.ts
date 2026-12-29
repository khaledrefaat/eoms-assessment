import { buildRequestsCsv } from "@/lib/csv";
import { exportRequests } from "@/lib/db/request-queries";
import { requestExportFilters } from "@/lib/requests";
import { getCurrentSession } from "@/lib/session";

const noStore = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
	if (!(await getCurrentSession())) {
		return Response.json(
			{ error: "Sign in to continue." },
			{ status: 401, headers: noStore },
		);
	}

	const filters = requestExportFilters.safeParse(
		Object.fromEntries(new URL(request.url).searchParams),
	);
	if (!filters.success) {
		return Response.json(
			{ error: "Invalid export filters." },
			{ status: 400, headers: noStore },
		);
	}

	const rows = exportRequests(filters.data);
	const csv = buildRequestsCsv(rows);

	return new Response(csv, {
		headers: {
			...noStore,
			"Content-Type": "text/csv; charset=utf-8",
			"Content-Disposition": 'attachment; filename="metrodispatch-requests.csv"',
		},
	});
}
