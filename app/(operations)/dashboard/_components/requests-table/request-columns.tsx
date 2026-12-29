import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import type { RequestPage } from "@/lib/requests";
import { statuses } from "../request-statuses";

const timestamp = new Intl.DateTimeFormat("en", { dateStyle: "short", timeStyle: "medium" });
export const requestColumns: ColumnDef<RequestPage["rows"][number]>[] = [
  { accessorKey: "id", header: "Request ID", cell: ({ row }) => <span className="font-mono text-xs">{row.original.id}</span> },
  { accessorKey: "customerName", header: "Customer" },
  { accessorKey: "providerName", header: "Assigned provider", cell: ({ row }) => row.original.providerName ?? <span className="text-muted-foreground">Unassigned</span> },
  { accessorKey: "status", header: "Status", cell: ({ row }) => {
    const status = statuses[row.original.status];
    return <Badge className={status.color}>{status.label}</Badge>;
  } },
  { accessorKey: "createdAt", header: "Created", cell: ({ row }) => <span className="font-mono text-xs">{timestamp.format(new Date(row.original.createdAt))}</span> },
  { accessorKey: "updatedAt", header: "Last updated", cell: ({ row }) => <span className="font-mono text-xs">{timestamp.format(new Date(row.original.updatedAt))}</span> },
];

export const requestColumnIds = requestColumns.map((column) => {
  if (column.id) return column.id;
  if ("accessorKey" in column && typeof column.accessorKey === "string") {
    return column.accessorKey;
  }
  throw new Error("Each request column must define an id or string accessorKey.");
});

