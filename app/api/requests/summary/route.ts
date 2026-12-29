import { summarizeRequests } from "@/lib/db/request-queries";
import { getCurrentSession } from "@/lib/session";

const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  if (!await getCurrentSession()) {
    return Response.json({ error: "Sign in to continue." }, { status: 401, headers });
  }

  return Response.json(summarizeRequests(), { headers });
}
