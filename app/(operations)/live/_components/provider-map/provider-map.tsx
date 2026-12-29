"use client";

import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import L from "leaflet";
import { MarkerClusterGroup } from "leaflet.markercluster";
import { LocateFixed, Minus, Plus } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import type { ProviderItem } from "@/lib/providers";
import { getProviderDisplayState } from "../provider-format";
import { createProviderIcon } from "./provider-map-icons";
import { SelectedProviderCard } from "./selected-provider-card";

const DEFAULT_CENTER: [number, number] = [37.7775, -122.42];
const DEFAULT_ZOOM = 14;

type Props = {
	providers: ProviderItem[];
	selectedProviderId: string | null;
	onSelectProvider: (id: string | null) => void;
	nowMs: number;
};

export function ProviderMap({
	providers,
	selectedProviderId,
	onSelectProvider,
	nowMs,
}: Props) {
	const containerRef = useRef<HTMLDivElement | null>(null);
	const mapRef = useRef<L.Map | null>(null);
	const clusterGroupRef = useRef<MarkerClusterGroup | null>(null);
	const markersRef = useRef<Map<string, L.Marker>>(new Map());
	const hasFittedInitialBoundsRef = useRef(false);
	const onSelectRef = useRef(onSelectProvider);
	const providersRef = useRef(providers);

	useEffect(() => {
		onSelectRef.current = onSelectProvider;
		providersRef.current = providers;
	}, [onSelectProvider, providers]);

	useEffect(() => {
		if (!containerRef.current || mapRef.current) return;

		const map = L.map(containerRef.current, {
			center: DEFAULT_CENTER,
			zoom: DEFAULT_ZOOM,
			zoomControl: false,
			attributionControl: true,
		});

		L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
			attribution: "&copy; OpenStreetMap contributors",
			maxZoom: 19,
		}).addTo(map);

		const clusterGroup = new MarkerClusterGroup({
			showCoverageOnHover: false,
			maxClusterRadius: 48,
			spiderfyOnMaxZoom: true,
			iconCreateFunction(cluster) {
				const count = cluster.getChildCount();
				return L.divIcon({
					className: "metrodispatch-cluster-marker",
					iconSize: [38, 38],
					iconAnchor: [19, 19],
					html: `<div style="width:38px;height:38px;border-radius:9999px;display:flex;align-items:center;justify-content:center;background:var(--card);color:var(--primary);border:2px solid var(--primary);font-size:13px;font-weight:600;box-shadow:0 3px 8px rgba(17,24,39,0.16);">${count}</div>`,
				});
			},
		});
		map.addLayer(clusterGroup as unknown as L.Layer);

		mapRef.current = map;
		clusterGroupRef.current = clusterGroup;
		const markers = markersRef.current;
		const resizeObserver = new ResizeObserver(() => {
			map.invalidateSize({ animate: false });
		});
		resizeObserver.observe(containerRef.current);

		return () => {
			resizeObserver.disconnect();
			clusterGroup.clearLayers();
			markers.clear();
			map.remove();
			clusterGroupRef.current = null;
			mapRef.current = null;
			hasFittedInitialBoundsRef.current = false;
		};
	}, []);

	useEffect(() => {
		const map = mapRef.current;
		const clusterGroup = clusterGroupRef.current;
		if (!map || !clusterGroup) return;

		const activeIds = new Set(providers.map((provider) => provider.id));
		for (const [id, marker] of markersRef.current.entries()) {
			if (!activeIds.has(id)) {
				clusterGroup.removeLayer(marker);
				markersRef.current.delete(id);
			}
		}

		for (const provider of providers) {
			const display = getProviderDisplayState(provider, nowMs);
			const isSelected = provider.id === selectedProviderId;
			const icon = createProviderIcon(display.markerKind, isSelected);
			const existing = markersRef.current.get(provider.id);
			const label = `${provider.name} (${display.label}${display.stale ? ", Stale location" : ""})`;

			if (existing) {
				existing.setLatLng([provider.latitude, provider.longitude]);
				existing.setIcon(icon);
				existing.setZIndexOffset(isSelected ? 500 : 0);
				existing.options.title = label;
				existing.options.alt = label;
				const element = existing.getElement();
				if (element) {
					element.title = label;
					element.setAttribute("aria-label", label);
					element.setAttribute("alt", label);
				}
			} else {
				const marker = L.marker([provider.latitude, provider.longitude], {
					icon,
					title: label,
					alt: label,
					zIndexOffset: isSelected ? 500 : 0,
				});
				marker.on("click", () => {
					onSelectRef.current(provider.id);
				});
				clusterGroup.addLayer(marker);
				marker.getElement()?.setAttribute("aria-label", label);
				markersRef.current.set(provider.id, marker);
			}
		}

		clusterGroup.refreshClusters();

		if (!hasFittedInitialBoundsRef.current && providers.length > 0) {
			const bounds = L.latLngBounds(
				providers.map(
					(provider) => [provider.latitude, provider.longitude] as [number, number],
				),
			);
			map.fitBounds(bounds, { padding: [56, 56], maxZoom: 15 });
			hasFittedInitialBoundsRef.current = true;
		}
	}, [providers, selectedProviderId, nowMs]);

	useEffect(() => {
		const map = mapRef.current;
		const clusterGroup = clusterGroupRef.current;
		if (!map || !selectedProviderId) return;
		const marker = markersRef.current.get(selectedProviderId);
		if (marker && clusterGroup) {
			clusterGroup.zoomToShowLayer(marker, () => {
				map.panTo(marker.getLatLng(), { animate: true });
			});
			return;
		}
		const selected = providersRef.current.find(
			(item) => item.id === selectedProviderId,
		);
		if (!selected) return;
		map.panTo([selected.latitude, selected.longitude], { animate: true });
	}, [selectedProviderId]);

	const selectedProvider =
		providers.find((provider) => provider.id === selectedProviderId) ?? null;

	function handleFitAll() {
		const map = mapRef.current;
		if (!map || providers.length === 0) return;
		const bounds = L.latLngBounds(
			providers.map(
				(provider) => [provider.latitude, provider.longitude] as [number, number],
			),
		);
		map.fitBounds(bounds, { padding: [56, 56], maxZoom: 15 });
	}

	return (
		<section
			aria-label="Provider map"
			className="relative min-h-[420px] flex-1 overflow-hidden bg-muted/30 lg:min-h-0"
		>
			<div
				ref={containerRef}
				className="h-full w-full [&_.leaflet-control-attribution]:bg-card/85 [&_.leaflet-control-attribution]:text-[10px] [&_.leaflet-tile-pane]:opacity-90 [&_.leaflet-tile-pane]:saturate-75"
			/>

			{selectedProvider && (
				<SelectedProviderCard provider={selectedProvider} nowMs={nowMs}
					onClose={() => onSelectProvider(null)} />
			)}

			<div
				aria-label="Map controls"
				className="absolute top-4 right-4 z-[400] flex flex-col overflow-hidden rounded-lg border bg-card shadow-sm"
			>
				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					className="rounded-none border-b"
					aria-label="Zoom in"
					onClick={() => mapRef.current?.zoomIn()}
				>
					<Plus className="size-4" aria-hidden />
				</Button>
				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					className="rounded-none border-b"
					aria-label="Zoom out"
					onClick={() => mapRef.current?.zoomOut()}
				>
					<Minus className="size-4" aria-hidden />
				</Button>
				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					className="rounded-none"
					aria-label="Fit all providers"
					onClick={handleFitAll}
				>
					<LocateFixed className="size-4" aria-hidden />
				</Button>
			</div>

			<div
				aria-label="Map legend"
				className="absolute right-4 bottom-8 z-[400] flex flex-wrap items-center gap-3 rounded-lg border bg-card/95 px-3 py-1.5 text-xs text-foreground shadow-sm backdrop-blur-xs"
			>
				<span className="inline-flex items-center gap-1.5">
					<span className="size-2.5 rounded-full bg-primary" aria-hidden />
					En route
				</span>
				<span className="inline-flex items-center gap-1.5">
					<span className="size-2.5 rounded-full bg-emerald-500" aria-hidden />
					Available
				</span>
				<span className="inline-flex items-center gap-1.5">
					<span className="size-2.5 rounded-full bg-amber-400" aria-hidden />
					Stale (&gt;5m)
				</span>
			</div>
		</section>
	);
}
