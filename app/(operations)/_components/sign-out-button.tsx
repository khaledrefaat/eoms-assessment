"use client";

import { LogOut } from "lucide-react";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { signOut } from "../_actions/sign-out";

export function SignOutButton() {
	const [error, formAction, pending] = useActionState(signOut, null);

	return (
		<form action={formAction} className="space-y-2">
			<Button
				type="submit"
				variant="outline"
				disabled={pending}
				aria-label={pending ? "Signing out" : "Sign out"}
				title={pending ? "Signing out…" : "Sign out"}
				className="group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:p-0"
			>
				<LogOut className="size-4" aria-hidden />
				<span className="group-data-[collapsible=icon]:hidden">
					{pending ? "Signing out…" : "Sign out"}
				</span>
			</Button>
			{!pending && error && (
				<p role="alert" className="text-sm text-destructive group-data-[collapsible=icon]:hidden">{error}</p>
			)}
		</form>
	);
}
