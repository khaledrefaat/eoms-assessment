import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getAuth } from "./auth";

export async function getCurrentSession() {
	return getAuth().api.getSession({ headers: await headers() });
}

export const requireSession = cache(async () => {
	const session = await getCurrentSession();
	if (!session) redirect("/sign-in");
	return session;
});
