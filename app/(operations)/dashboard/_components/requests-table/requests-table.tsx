"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
	flexRender,
	getCoreRowModel,
	useReactTable,
} from "@tanstack/react-table";
import { useMemo, useState } from "react";
import {
	Table,
	TableBody,
	TableCell,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import type { RequestPage } from "@/lib/requests";
import { RequestDetailSheet } from "../request-detail-sheet/request-detail-sheet";
import {
	fetchData,
	LoadError,
	useExpiredSession,
} from "../../../_components/operations-query";
import { createRequestColumns } from "./request-columns";
import { RequestHeaderCell } from "./request-header-cell";
import { RequestsEmptyState } from "./requests-empty-state";
import { RequestsPagination } from "./requests-pagination";
import {
	RequestRowsSkeleton,
	RequestsPaginationSkeleton,
} from "./requests-skeleton";
import { RequestsToolbar } from "./requests-toolbar";
import { useRequestFilters } from "./use-request-filters";

export function RequestsTable({ isAdmin }: { isAdmin: boolean }) {
	const [selectedRequestId, setSelectedRequestId] = useState<string | null>(
		null,
	);
	const {
		filters,
		params,
		setSearch,
		setStatus,
		setSort,
		setPage,
		clearFilters,
	} = useRequestFilters();
	const page = useQuery({
		queryKey: ["requests", "list", filters],
		queryFn: ({ signal }) =>
			fetchData<RequestPage>(`/api/requests?${params}`, { signal }),
		placeholderData: keepPreviousData,
	});

	const expired = useExpiredSession(page.error);
	const columns = useMemo(
		() => createRequestColumns(setSelectedRequestId),
		[],
	);

	const table = useReactTable({
		data: page.data?.rows ?? [],
		columns,
		getCoreRowModel: getCoreRowModel(),
		manualPagination: true,
		manualSorting: true,
		manualFiltering: true,
		rowCount: page.data?.total ?? 0,
		state: {
			pagination: {
				pageIndex: (page.data?.page ?? filters.page) - 1,
				pageSize: page.data?.pageSize ?? filters.pageSize,
			},
		},
	});

	if (expired) return <p role="status">Returning to sign-in…</p>;

	const total = page.data?.total ?? 0;
	const isEmpty =
		page.isSuccess && !page.isPlaceholderData && page.data.rows.length === 0;
	const exportParams = new URLSearchParams({
		q: filters.q,
		sort: filters.sort,
		direction: filters.direction,
	});
	if (filters.status) exportParams.set("status", filters.status);

	return (
		<>
			<section
				aria-label="Requests"
				className="min-w-0 overflow-hidden rounded-lg border bg-card"
			>
				<RequestsToolbar
					search={filters.q}
					status={filters.status}
					exportUrl={`/api/requests/export?${exportParams}`}
					onSearch={setSearch}
					onStatusChange={setStatus}
				/>
				{page.isError ? (
					<div className="p-4">
						<LoadError
							message="Could not load requests."
							retry={() => void page.refetch()}
						/>
					</div>
				) : (
					<>
						<div
							tabIndex={0}
							role="region"
							aria-label="Request results"
							aria-busy={page.isFetching}
							className="overflow-x-auto"
						>
							<Table className="min-w-[820px]">
								<TableHeader className="bg-muted">
									{table.getHeaderGroups().map((group) => (
										<TableRow key={group.id}>
											{group.headers.map((header) => (
												<RequestHeaderCell
													key={header.id}
													header={header}
													sort={filters.sort}
													direction={filters.direction}
													onSort={setSort}
												/>
											))}
										</TableRow>
									))}
								</TableHeader>
								<TableBody
									className={
										page.isPlaceholderData
											? "opacity-60 transition-opacity"
											: undefined
									}
								>
									{page.isPending ? (
										<RequestRowsSkeleton
											rows={filters.pageSize}
											columnIds={table
												.getVisibleLeafColumns()
												.map((column) => column.id)}
										/>
									) : (
										table.getRowModel().rows.map((row) => (
											<TableRow key={row.original.id}>
												{row.getVisibleCells().map((cell) => (
													<TableCell key={cell.id} className="px-4 py-3">
														{flexRender(
															cell.column.columnDef.cell,
															cell.getContext(),
														)}
													</TableCell>
												))}
											</TableRow>
										))
									)}
								</TableBody>
							</Table>
						</div>
						{isEmpty && (
							<RequestsEmptyState
								hasOtherPages={total > 0}
								onReset={() => (total > 0 ? setPage(1) : clearFilters())}
							/>
						)}
						{page.isPlaceholderData && (
							<p role="status" className="sr-only">
								Updating requests. Previous results are shown until the update
								completes.
							</p>
						)}
						{page.isPending ? (
							<RequestsPaginationSkeleton />
						) : page.data ? (
							<RequestsPagination
								data={page.data}
								disabled={page.isPlaceholderData}
								onPageChange={setPage}
							/>
						) : null}
					</>
				)}
			</section>

			<RequestDetailSheet
				requestId={selectedRequestId}
				isAdmin={isAdmin}
				onOpenChange={(open) => {
					if (!open) setSelectedRequestId(null);
				}}
			/>
		</>
	);
}
