import type { ReactNode } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import type { ProviderStatus, RequestDetails } from "@/lib/requests";
import { statuses } from "../request-statuses";

const timestamp = new Intl.DateTimeFormat("en", {
	dateStyle: "medium",
	timeStyle: "medium",
});

const providerStatusLabels: Record<ProviderStatus, string> = {
	available: "Available",
	en_route: "En route",
	offline: "Offline",
};

function formatCoordinates(point: { latitude: number; longitude: number }) {
	return `${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}`;
}

function DetailRow({ label, value }: { label: string; value: ReactNode }) {
	return (
		<div className="grid gap-1">
			<dt className="text-xs font-medium text-muted-foreground">{label}</dt>
			<dd className="text-sm text-foreground">{value}</dd>
		</div>
	);
}

export type DetailNotice = {
	variant: "default" | "destructive";
	message: string;
};

type Props = {
	request: RequestDetails;
	notice: DetailNotice | null;
};

export function RequestDetailContent({ request, notice }: Props) {
	return (
		<div className="grid gap-4 px-4">
			{notice && (
				<Alert variant={notice.variant}>
					<AlertDescription>{notice.message}</AlertDescription>
				</Alert>
			)}

			<div className="flex items-center justify-between gap-2">
				<span className="text-xs font-medium text-muted-foreground">
					Status
				</span>
				<Badge className={statuses[request.status].color}>
					{statuses[request.status].label}
				</Badge>
			</div>

			<Separator />

			<dl className="grid gap-3">
				<DetailRow label="Customer" value={request.customerName} />
				<DetailRow
					label="Assigned provider"
					value={
						request.provider ? (
							<span className="inline-flex flex-wrap items-center gap-2">
								<span>{request.provider.name}</span>
								<Badge variant="outline">
									{providerStatusLabels[request.provider.status]}
								</Badge>
							</span>
						) : (
							<span className="text-muted-foreground">Unassigned</span>
						)
					}
				/>
			</dl>

			<Separator />

			<dl className="grid gap-3">
				<DetailRow
					label="Pickup coordinates"
					value={
						<span className="font-mono text-xs">
							{formatCoordinates(request.pickup)}
						</span>
					}
				/>
				<DetailRow
					label="Destination coordinates"
					value={
						<span className="font-mono text-xs">
							{formatCoordinates(request.destination)}
						</span>
					}
				/>
			</dl>

			<Separator />

			<dl className="grid gap-3">
				<DetailRow
					label="Created"
					value={
						<span className="font-mono text-xs">
							{timestamp.format(new Date(request.createdAt))}
						</span>
					}
				/>
				<DetailRow
					label="Last updated"
					value={
						<span className="font-mono text-xs">
							{timestamp.format(new Date(request.updatedAt))}
						</span>
					}
				/>
			</dl>
		</div>
	);
}
