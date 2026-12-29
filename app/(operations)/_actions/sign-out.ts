"use server";

import { redirect } from "next/navigation";
import { postAuth } from "@/lib/auth-action-request";

const signOutError = "Could not sign out. Please try again.";

export async function signOut(): Promise<string | null> {
	try {
		const response = await postAuth("/sign-out");
		if (!response.ok) return signOutError;
	} catch (error) {
		console.error("Sign-out action failed", error instanceof Error ? error.name : "Unknown error");
		return signOutError;
	}

	redirect("/sign-in");
}
