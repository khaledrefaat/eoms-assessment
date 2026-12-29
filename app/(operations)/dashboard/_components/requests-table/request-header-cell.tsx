import { flexRender, type Header } from "@tanstack/react-table";
import { ArrowDown, ArrowDownUp, ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TableHead } from "@/components/ui/table";
import { type RequestPage, requestSortFields } from "@/lib/requests";

type RequestRow = RequestPage["rows"][number];
type SortField = (typeof requestSortFields)[number];

type Props = {
	header: Header<RequestRow, unknown>;
	sort: SortField;
	direction: "asc" | "desc";
	onSort: (field: SortField) => void;
};

export function RequestHeaderCell({ header, sort, direction, onSort }: Props) {
	const sortField = requestSortFields.find(
		(field) => field === header.column.id,
	);
	const isActive = sortField !== undefined && sort === sortField;
	const SortIcon = !isActive
		? ArrowDownUp
		: direction === "asc"
			? ArrowUp
			: ArrowDown;
	const ariaSort = isActive
		? direction === "asc"
			? "ascending"
			: "descending"
		: undefined;
	const label = flexRender(header.column.columnDef.header, header.getContext());

	return (
		<TableHead scope="col" aria-sort={ariaSort}>
			{sortField ? (
				<Button variant="ghost" size="sm" onClick={() => onSort(sortField)}>
					{label}
					<SortIcon className="size-3 text-muted-foreground" aria-hidden />
				</Button>
			) : (
				label
			)}
		</TableHead>
	);
}
