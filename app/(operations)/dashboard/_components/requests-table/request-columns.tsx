import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { RequestPage } from "@/lib/requests";
import { statuses } from "../request-statuses";

const timestamp = new Intl.DateTimeFormat("en", {
	dateStyle: "short",
	timeStyle: "medium",
});

type RequestRow = RequestPage["rows"][number];

export function createRequestColumns(
	onInspect: (requestId: string) => void,
): ColumnDef<RequestRow>[] {
	return [
		{
			accessorKey: "id",
			header: "Request ID",
			cell: ({ row }) => (
				<span className="font-mono text-xs">{row.original.id}</span>
			),
		},
		{ accessorKey: "customerName", header: "Customer" },
		{
			accessorKey: "providerName",
			header: "Assigned provider",
			cell: ({ row }) =>
				row.original.providerName ?? (
					<span className="text-muted-foreground">Unassigned</span>
				),
		},
		{
			accessorKey: "status",
			header: "Status",
			cell: ({ row }) => {
				const status = statuses[row.original.status];
				return <Badge className={status.color}>{status.label}</Badge>;
			},
		},
		{
			accessorKey: "createdAt",
			header: "Created",
			cell: ({ row }) => (
				<span className="font-mono text-xs">
					{timestamp.format(new Date(row.original.createdAt))}
				</span>
			),
		},
		{
			accessorKey: "updatedAt",
			header: "Last updated",
			cell: ({ row }) => (
				<span className="font-mono text-xs">
					{timestamp.format(new Date(row.original.updatedAt))}
				</span>
			),
		},
		{
			id: "actions",
			header: "Actions",
			cell: ({ row }) => (
				<Button
					variant="outline"
					size="sm"
					onClick={() => onInspect(row.original.id)}
					aria-label={`Inspect ${row.original.id}`}
				>
					Inspect
				</Button>
			),
		},
	];
}

export const requestColumnIds = createRequestColumns(() => {}).map((column) => {
	if (column.id) return column.id;
	if ("accessorKey" in column && typeof column.accessorKey === "string") {
		return column.accessorKey;
	}
	throw new Error("Each request column must define an id or string accessorKey.");
});
