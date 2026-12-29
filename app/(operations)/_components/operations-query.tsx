"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useEffect, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { mergeProviderSnapshots, type ProvidersResponse } from "@/lib/providers";

export class RequestError extends Error {
	constructor(
		readonly status: number,
		message = "Request failed.",
	) {
		super(message);
		this.name = "RequestError";
	}
}

async function readErrorMessage(response: Response): Promise<string> {
	try {
		const data = (await response.json()) as { error?: unknown };
		if (typeof data.error === "string" && data.error.trim().length > 0) {
			return data.error;
		}
	} catch {
		// Fall back to a generic message if the response body is not JSON.
	}
	return "Could not complete the request.";
}

export async function fetchData<T>(
	url: string,
	init?: RequestInit,
): Promise<T> {
	const response = await fetch(url, init);
	if (!response.ok) {
		throw new RequestError(response.status, await readErrorMessage(response));
	}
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

export function OperationsQueryProvider({
	children,
}: {
	children: ReactNode;
}) {
	const [client] = useState(
		() => {
			const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
			queryClient.setQueryDefaults(["providers"], {
				structuralSharing: (current, incoming) => mergeProviderSnapshots(
					current as ProvidersResponse | undefined, incoming as ProvidersResponse,
				),
			});
			return queryClient;
		},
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
