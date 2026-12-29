import { listRequests } from "@/lib/db/request-queries";
import { requestFilters } from "@/lib/requests";
import { getCurrentSession } from "@/lib/session";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  if (!await getCurrentSession()) {
    return Response.json({ error: "Sign in to continue." }, { status: 401, headers });
  }

  const filters = requestFilters.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!filters.success) {
    return Response.json({ error: "Invalid request filters." }, { status: 400, headers });
  }

  return Response.json(listRequests(filters.data), { headers });
}
