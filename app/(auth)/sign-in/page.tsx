import { Compass } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { SignInForm } from "./_components/sign-in-form";

export default function SignInPage() {
	return (
		<main className="flex min-h-dvh items-center justify-center px-4 py-10 sm:px-6 sm:py-16">
			<div className="w-full max-w-[496px] space-y-7">
				<header className="flex flex-col items-center gap-3 text-center">
					<span className="grid size-12 place-items-center rounded-xl bg-primary text-primary-foreground">
						<Compass className="size-6" aria-hidden="true" />
					</span>
					<div className="space-y-1">
						<h1 className="text-2xl leading-tight font-semibold tracking-tight sm:text-[28px]">
							Service Request Operations
						</h1>
						<p className="mx-auto max-w-sm text-sm leading-relaxed text-muted-foreground sm:text-base">
							Sign in to monitor requests and live providers.
						</p>
					</div>
				</header>
				<Card className="py-5 sm:py-6">
					<CardContent className="px-5 sm:px-6">
						<SignInForm />
					</CardContent>
				</Card>
			</div>
		</main>
	);
}
