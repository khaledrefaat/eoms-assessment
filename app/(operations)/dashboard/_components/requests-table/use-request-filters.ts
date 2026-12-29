import { useSearchParams } from "next/navigation";
import type { z } from "zod";
import { type RequestStatus, requestFilters } from "@/lib/requests";

type Filters = z.infer<typeof requestFilters>;

function parseFilters(searchParams: URLSearchParams): Filters {
	const raw = Object.fromEntries(searchParams);
	const { shape } = requestFilters;
	const parseField = <K extends keyof Filters>(key: K): Filters[K] => {
		const parsed = shape[key].safeParse(raw[key]);
		return (
			parsed.success ? parsed.data : shape[key].parse(undefined)
		) as Filters[K];
	};

	return {
		q: parseField("q"),
		status: parseField("status"),
		sort: parseField("sort"),
		direction: parseField("direction"),
		page: parseField("page"),
		pageSize: parseField("pageSize"),
	};
}

export function useRequestFilters() {
	const searchParams = useSearchParams();
	const filters = parseFilters(searchParams);
	const params = new URLSearchParams({
		q: filters.q,
		sort: filters.sort,
		direction: filters.direction,
		page: String(filters.page),
		pageSize: String(filters.pageSize),
	});
	if (filters.status) params.set("status", filters.status);

	function update(values: Record<string, string | undefined>) {
		const next = new URLSearchParams(params);
		for (const [key, value] of Object.entries(values)) {
			if (value === undefined || value === "") next.delete(key);
			else next.set(key, value);
		}
		window.history.pushState(null, "", `?${next}`);
	}

	function setSearch(search: string) {
		update({ q: search.trim(), page: "1" });
	}

	function setStatus(status?: RequestStatus) {
		update({ status, page: "1" });
	}

	function setSort(sort: Filters["sort"]) {
		const direction =
			filters.sort === sort && filters.direction === "asc" ? "desc" : "asc";
		update({ sort, direction, page: "1" });
	}

	function setPage(page: number) {
		update({ page: String(page) });
	}

	function clearFilters() {
		update({ q: "", status: undefined, page: "1" });
	}

	return {
		filters,
		params,
		setSearch,
		setStatus,
		setSort,
		setPage,
		clearFilters,
	};
}
