"use client";

import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import {
	isProviderLocationStale,
	type ProvidersResponse,
} from "@/lib/providers";
import {
	fetchData,
	LoadError,
	useExpiredSession,
} from "../../_components/operations-query";
import { LiveOperationsSkeleton, MapSkeleton } from "./live-skeleton";
import { ProviderListPanel } from "./provider-list-panel";

const ProviderMap = dynamic(
	() => import("./provider-map/provider-map").then((mod) => mod.ProviderMap),
	{
		ssr: false,
		loading: () => <MapSkeleton />,
	},
);

const RELATIVE_TIME_TICK_MS = 5_000;

export function LiveOperationsWorkspace() {
	const [filter, setFilter] = useState("");
	const [selectedProviderId, setSelectedProviderId] = useState<string | null>(
		null,
	);
	const [nowMs, setNowMs] = useState(() => Date.now());

	const providersQuery = useQuery({
		queryKey: ["providers"],
		queryFn: ({ signal }) =>
			fetchData<ProvidersResponse>("/api/providers", { signal }),
	});

	useEffect(() => {
		const timer = window.setInterval(() => {
			setNowMs(Date.now());
		}, RELATIVE_TIME_TICK_MS);
		return () => window.clearInterval(timer);
	}, []);

	const expired = useExpiredSession(providersQuery.error);
	const allProviders = useMemo(
		() => providersQuery.data?.providers ?? [],
		[providersQuery.data?.providers],
	);

	const staleCount = useMemo(
		() =>
			allProviders.filter((provider) =>
				isProviderLocationStale(provider.locationUpdatedAt, nowMs),
			).length,
		[allProviders, nowMs],
	);

	const filteredProviders = useMemo(() => {
		const query = filter.trim().toLowerCase();
		if (!query) return allProviders;
		return allProviders.filter(
			(provider) =>
				provider.name.toLowerCase().includes(query) ||
				provider.id.toLowerCase().includes(query),
		);
	}, [allProviders, filter]);

	if (expired) {
		return (
			<p role="status" className="p-6 text-sm">
				Returning to sign-in…
			</p>
		);
	}

	if (providersQuery.isPending) {
		return <LiveOperationsSkeleton />;
	}

	if (providersQuery.isError) {
		return (
			<div className="p-4 sm:p-6">
				<LoadError
					message="Could not load live providers."
					retry={() => void providersQuery.refetch()}
				/>
			</div>
		);
	}

	return (
		<div className="grid min-h-[calc(100dvh-3.5rem)] grid-cols-1 lg:h-[calc(100dvh-3.5rem)] lg:grid-cols-[20rem_1fr]">
			<ProviderListPanel
				providers={filteredProviders}
				totalCount={allProviders.length}
				staleCount={staleCount}
				filter={filter}
				onFilterChange={setFilter}
				selectedProviderId={selectedProviderId}
				onSelectProvider={(id) => setSelectedProviderId(id)}
				nowMs={nowMs}
			/>
			<ProviderMap
				providers={filteredProviders}
				selectedProviderId={selectedProviderId}
				onSelectProvider={setSelectedProviderId}
				nowMs={nowMs}
			/>
		</div>
	);
}
