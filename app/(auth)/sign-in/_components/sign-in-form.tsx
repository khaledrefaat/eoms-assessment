"use client";

import { CircleAlert, Eye, EyeOff } from "lucide-react";
import { useActionState, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { demoAccounts, demoPassword } from "@/lib/demo";
import { signIn } from "../_actions/sign-in";

export function SignInForm() {
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [showPassword, setShowPassword] = useState(false);
	const [state, formAction, pending] = useActionState(signIn, { error: null });

	return (
		<form className="flex flex-col gap-4" action={formAction} noValidate>
			{!pending && state.error && (
				<Alert variant="destructive" className="border-destructive/30 bg-destructive/10">
					<CircleAlert aria-hidden="true" />
					<AlertDescription>{state.error}</AlertDescription>
				</Alert>
			)}
			<div className="grid gap-2">
				<Label htmlFor="email">Email</Label>
				<Input
					id="email"
					name="email"
					type="email"
					autoComplete="username"
					required
					className="h-11 px-3"
					value={email}
					onChange={(event) => setEmail(event.target.value)}
					disabled={pending}
				/>
			</div>
			<div className="grid gap-2">
				<Label htmlFor="password">Password</Label>
				<div className="relative">
					<Input
						id="password"
						name="password"
						type={showPassword ? "text" : "password"}
						autoComplete="current-password"
						required
						className="h-11 pr-11 pl-3"
						value={password}
						onChange={(event) => setPassword(event.target.value)}
						disabled={pending}
					/>
					<Button
						type="button"
						variant="ghost"
						size="icon"
						aria-label={showPassword ? "Hide password" : "Show password"}
						aria-controls="password"
						className="absolute inset-y-1 right-1 size-9 text-muted-foreground"
						onClick={() => setShowPassword((visible) => !visible)}
						disabled={pending}
					>
						{showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
					</Button>
				</div>
			</div>
			<Button type="submit" className="h-10" disabled={pending}>
				{pending ? "Signing in…" : "Sign in"}
			</Button>
			<Separator className="my-1" />
			<section className="grid gap-2" aria-labelledby="test-accounts">
				<h2 id="test-accounts" className="text-sm font-medium">Test accounts</h2>
				<ul className="grid gap-2">
					{demoAccounts.map((demo) => (
						<li key={demo.id} className="flex items-center justify-between gap-2 rounded-lg border bg-muted px-3 py-2">
							<div className="min-w-0">
								<p className="text-sm leading-snug font-medium">{demo.label}</p>
								<p className="mt-0.5 text-xs leading-snug break-all text-muted-foreground">
									{demo.email}
								</p>
							</div>
							<Button
								type="button"
								variant="outline"
								size="sm"
								aria-label={`Use ${demo.label} account`}
								className="shrink-0 text-primary"
								disabled={pending}
								onClick={() => {
									setEmail(demo.email);
									setPassword(demoPassword);
									setShowPassword(false);
								}}
							>
								Use
							</Button>
						</li>
					))}
				</ul>
			</section>
		</form>
	);
}
