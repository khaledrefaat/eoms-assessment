"use client";

import { Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ProviderItem } from "@/lib/providers";
import { cn } from "@/lib/utils";
import {
	formatCoordinates,
	formatRelativeAge,
	getProviderDisplayState,
} from "./provider-format";

type Props = {
	providers: ProviderItem[];
	totalCount: number;
	staleCount: number;
	filter: string;
	onFilterChange: (value: string) => void;
	selectedProviderId: string | null;
	onSelectProvider: (id: string) => void;
	nowMs: number;
};

export function ProviderListPanel({
	providers,
	totalCount,
	staleCount,
	filter,
	onFilterChange,
	selectedProviderId,
	onSelectProvider,
	nowMs,
}: Props) {
	return (
		<aside
			aria-label="Providers"
			className="flex min-h-0 flex-col border-b bg-card lg:border-r lg:border-b-0"
		>
			<div className="grid gap-3 p-4 pb-3">
				<div className="flex items-baseline justify-between gap-2">
					<h2 className="text-sm font-semibold">Providers ({totalCount})</h2>
					<span className="font-mono text-xs text-muted-foreground">
						{staleCount} stale
					</span>
				</div>
				<div className="relative">
					<Search
						className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
						aria-hidden
					/>
					<Input
						value={filter}
						onChange={(event) => onFilterChange(event.target.value)}
						aria-label="Filter providers"
						placeholder="Filter provider or ID…"
						className="bg-muted/50 pl-8"
					/>
				</div>
			</div>

			<div className="flex-1 overflow-y-auto px-4 pb-4">
				{providers.length === 0 ? (
					<div className="grid justify-items-center gap-2 rounded-lg border border-dashed px-4 py-8 text-center">
						<p className="text-sm font-medium">No matching providers.</p>
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={() => onFilterChange("")}
						>
							Clear filter
						</Button>
					</div>
				) : (
					<ul className="grid gap-2.5" aria-label="Provider list">
						{providers.map((provider) => {
							const display = getProviderDisplayState(provider, nowMs);
							const isSelected = provider.id === selectedProviderId;

							return (
								<li key={provider.id}>
									<button
										type="button"
										aria-pressed={isSelected}
										onClick={() => onSelectProvider(provider.id)}
										className={cn(
											"grid w-full gap-1.5 rounded-lg border bg-card p-3 text-left transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
											isSelected && "border-primary ring-1 ring-primary/25",
										)}
									>
										<div className="flex flex-wrap items-center justify-between gap-2">
											<span className="truncate text-sm font-medium text-foreground">
												{provider.name}
											</span>
											<Badge className={cn("shrink-0", display.badgeClass)}>
												{display.label}
											</Badge>
										</div>
										<div className="flex flex-wrap items-center justify-between gap-2 text-xs">
											<span className="font-mono text-muted-foreground">
												{formatCoordinates(
													provider.latitude,
													provider.longitude,
												)}
											</span>
											<span
												className={cn(
													"shrink-0 font-mono",
													display.stale
														? "font-medium text-status-warning-foreground"
														: "text-muted-foreground",
												)}
											>
												{display.stale && "Stale location · "}
												{formatRelativeAge(provider.locationUpdatedAt, nowMs)}
											</span>
										</div>
									</button>
								</li>
							);
						})}
					</ul>
				)}
			</div>
		</aside>
	);
}
