import L from "leaflet";
import type { ProviderDisplayState } from "../provider-format";

function buildMarkerSvg(kind: ProviderDisplayState["markerKind"]): string {
	switch (kind) {
		case "en_route":
			return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>`;
		case "available":
			return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>`;
		case "stale":
			return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`;
		case "offline":
			return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="6"/></svg>`;
	}
}

export function createProviderIcon(
	kind: ProviderDisplayState["markerKind"],
	selected: boolean,
): L.DivIcon {
	const styles: Record<
		ProviderDisplayState["markerKind"],
		{ bg: string; fg: string; border: string }
	> = {
		en_route: {
			bg: "var(--primary)",
			fg: "var(--primary-foreground)",
			border: "var(--primary)",
		},
		available: {
			bg: "var(--status-success)",
			fg: "var(--status-success-foreground)",
			border: "#86efac",
		},
		stale: {
			bg: "var(--status-warning)",
			fg: "var(--status-warning-foreground)",
			border: "#f59e0b",
		},
		offline: {
			bg: "var(--status-inactive)",
			fg: "var(--status-inactive-foreground)",
			border: "var(--border)",
		},
	};

	const palette = styles[kind];
	const ring = selected
		? "box-shadow: 0 0 0 4px rgba(67, 56, 202, 0.22), 0 4px 10px rgba(17, 24, 39, 0.16);"
		: "box-shadow: 0 2px 6px rgba(17, 24, 39, 0.14);";

	return L.divIcon({
		className: "metrodispatch-provider-marker",
		iconSize: [34, 34],
		iconAnchor: [17, 17],
		html: `<div style="width:34px;height:34px;border-radius:9999px;display:flex;align-items:center;justify-content:center;background:${palette.bg};color:${palette.fg};border:2px solid ${palette.border};${ring}">${buildMarkerSvg(kind)}</div>`,
	});
}
