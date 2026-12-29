import { asc, desc, eq } from "drizzle-orm";
import type { ProviderAssignedRequest, ProviderItem } from "../providers";
import { getDatabase } from "./connection";
import { providers, requests } from "./schema";

export function listProviders(): ProviderItem[] {
	const db = getDatabase();

	return db.transaction((tx) => {
		const providerRows = tx
			.select()
			.from(providers)
			.orderBy(asc(providers.id))
			.all();

		const activeRequests = tx
			.select({
				id: requests.id,
				customerName: requests.customerName,
				status: requests.status,
				providerId: requests.providerId,
			})
			.from(requests)
			.where(eq(requests.status, "accepted"))
			.orderBy(desc(requests.updatedAt), asc(requests.id))
			.all();

		const assignedByProvider = new Map<string, ProviderAssignedRequest>();
		for (const row of activeRequests) {
			if (row.providerId && !assignedByProvider.has(row.providerId)) {
				assignedByProvider.set(row.providerId, {
					id: row.id,
					customerName: row.customerName,
					status: row.status,
				});
			}
		}

		return providerRows.map((provider) => ({
			id: provider.id,
			name: provider.name,
			status: provider.status,
			latitude: provider.latitude,
			longitude: provider.longitude,
			locationUpdatedAt: provider.locationUpdatedAt.toISOString(),
			assignedRequest: assignedByProvider.get(provider.id) ?? null,
		}));
	});
}
