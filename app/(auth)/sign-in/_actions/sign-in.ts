"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { postAuth } from "@/lib/auth-action-request";

const credentialsSchema = z.object({
	email: z.string().trim().pipe(z.email("Enter a valid email address.")),
	password: z.string().min(1, "Enter your password."),
});

const fallbackError = "Could not sign in. Please try again.";
const authErrors: Partial<Record<number, string>> = {
	401: "Invalid email or password.",
	429: "Too many attempts. Try again shortly.",
};

type SignInState = { error: string | null };

export async function signIn(
	_previousState: SignInState,
	formData: FormData,
): Promise<SignInState> {
	const credentials = credentialsSchema.safeParse({
		email: formData.get("email"),
		password: formData.get("password"),
	});
	if (!credentials.success) {
		return { error: credentials.error.issues[0].message };
	}

	try {
		const response = await postAuth("/sign-in/email", credentials.data);
		if (!response.ok) {
			return { error: authErrors[response.status] ?? fallbackError };
		}
	} catch (error) {
		console.error("Sign-in action failed", error instanceof Error ? error.name : "Unknown error");
		return { error: fallbackError };
	}

	redirect("/dashboard");
}
