import type { RequestPage } from "./requests";

const FORMULA_TRIGGER = /^[=+\-@\t\r]/;

export function formatCsvCell(value: string | number | null | undefined): string {
	if (value === null || value === undefined) return "";
	let text = String(value);
	if (FORMULA_TRIGGER.test(text)) {
		text = `'${text}`;
	}
	if (/[",\n\r]/.test(text)) {
		return `"${text.replace(/"/g, '""')}"`;
	}
	return text;
}

export function buildRequestsCsv(rows: RequestPage["rows"]): string {
	const header = [
		"Request ID",
		"Customer",
		"Assigned Provider",
		"Status",
		"Created",
		"Last Updated",
	].join(",");

	const lines = rows.map((row) =>
		[
			row.id,
			row.customerName,
			row.providerName ?? "Unassigned",
			row.status,
			row.createdAt,
			row.updatedAt,
		]
			.map(formatCsvCell)
			.join(","),
	);

	return [header, ...lines].join("\r\n");
}
