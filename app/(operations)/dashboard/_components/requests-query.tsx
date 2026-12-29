"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useEffect, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

class RequestError extends Error {
	constructor(readonly status: number) {
		super("Could not load requests.");
	}
}

export async function fetchData<T>(
	url: string,
	signal: AbortSignal,
): Promise<T> {
	const response = await fetch(url, { signal });
	if (!response.ok) throw new RequestError(response.status);
	return response.json();
}

export function LoadError({
	message,
	retry,
}: {
	message: string;
	retry: () => void;
}) {
	return (
		<Alert variant="destructive">
			<AlertDescription className="flex flex-wrap items-center justify-between gap-2">
				{message}
				<Button variant="outline" size="sm" onClick={retry}>
					Retry
				</Button>
			</AlertDescription>
		</Alert>
	);
}

export function RequestsQueryProvider({ children }: { children: ReactNode }) {
	const [client] = useState(
		() => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
	);
	return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

export function useExpiredSession(error: Error | null) {
	const expired = error instanceof RequestError && error.status === 401;
	useEffect(() => {
		if (expired) window.location.replace("/sign-in");
	}, [expired]);
	return expired;
}
