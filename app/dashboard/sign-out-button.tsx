"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { signOut } from "./actions";

export function SignOutButton() {
	const [error, formAction, pending] = useActionState(signOut, null);

	return (
		<form action={formAction} className="space-y-2">
			<Button type="submit" variant="outline" disabled={pending}>
				{pending ? "Signing out…" : "Sign out"}
			</Button>
			{!pending && error && (
				<p role="alert" className="text-sm text-destructive">{error}</p>
			)}
		</form>
	);
}
