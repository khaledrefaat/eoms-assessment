import { hashPassword } from "better-auth/crypto";
import { openDatabase } from "../lib/db/index.ts";
import { account, providers, requests, user } from "../lib/db/schema.ts";
import { demoAccounts, demoPassword, demoPendingRequestId } from "../lib/demo.ts";
import type { RequestStatus } from "../lib/requests.ts";

const FIRST_REQUEST_NUMBER = 1001;
const MILLISECONDS_PER_SECOND = 1_000;
const MILLISECONDS_PER_MINUTE = 60_000;
const MILLISECONDS_PER_HOUR = 60 * MILLISECONDS_PER_MINUTE;
const MILLISECONDS_PER_DAY = 24 * MILLISECONDS_PER_HOUR;
const STALE_LOCATION_AGE_MS = 6 * MILLISECONDS_PER_MINUTE;
const PROVIDER_UPDATE_INTERVAL_MS = 5_000;
const STALE_PROVIDER_NAME = "Carlos Mendez";

const db = openDatabase();
const now = new Date();

const providerNames = [
	"Marcus Vance",
	"Priya Nair",
	"Carlos Mendez",
	"Hannah Kim",
	"Devon Brooks",
	"Sam Rivera",
];

const providerRows = providerNames.map(
	(name, index): typeof providers.$inferInsert => ({
		id: `PRO-${index + 1}`,
		name,
		status: index % 2 === 0 ? "available" : "en_route",
		latitude: 37.77 + index * 0.003,
		longitude: -122.43 + index * 0.004,
		locationUpdatedAt: new Date(
			now.getTime() -
				(name === STALE_PROVIDER_NAME
					? STALE_LOCATION_AGE_MS
					: index * PROVIDER_UPDATE_INTERVAL_MS),
		),
	}),
);

const firstNames = [
	"Alex",
	"Amara",
	"Blair",
	"Cameron",
	"David",
	"Drew",
	"Elena",
	"Emery",
	"Finley",
	"Harper",
	"Jules",
	"Lucas",
	"Maya",
	"Nadia",
];

const lastNames = [
	"Bennett",
	"Chen",
	"Diaz",
	"Kowalski",
	"Mansoor",
	"Okafor",
	"Patel",
	"Rostova",
];

// Deterministic realistic volume curve across the last 12 hours (total: 48 recent requests)
const LAST_12H_COUNTS = [2, 3, 3, 4, 5, 6, 6, 5, 4, 4, 3, 3] as const;
// Deterministic counts across hours 12..23 ago (total: 16 requests)
const PRIOR_12H_COUNTS = [1, 2, 1, 2, 1, 1, 2, 1, 1, 2, 1, 1] as const;
// Deterministic counts across days 2..6 ago (total: 20 requests -> grand total: 84 requests)
const PRIOR_DAYS_COUNTS = [4, 4, 3, 5, 4] as const;

type SeedBlueprint = {
	ageMs: number;
	status: RequestStatus;
};

const RECENT_STATUS_CYCLE: readonly RequestStatus[] = [
	"completed",
	"completed",
	"accepted",
	"pending",
	"completed",
	"completed",
	"pending",
	"accepted",
	"completed",
	"cancelled",
	"completed",
	"accepted",
];

const HISTORICAL_STATUS_CYCLE: readonly RequestStatus[] = [
	"completed",
	"completed",
	"completed",
	"completed",
	"cancelled",
	"completed",
	"completed",
	"accepted",
	"completed",
	"completed",
];

const blueprints: SeedBlueprint[] = [];

// Index 0: REQ-1001 is always the newest pending request for manual Admin cancellation
blueprints.push({ ageMs: MILLISECONDS_PER_MINUTE, status: "pending" });

// Fill last 12 hours (47 more requests + REQ-1001 = 48)
for (let hoursAgo = 0; hoursAgo < LAST_12H_COUNTS.length; hoursAgo += 1) {
	const countInHour =
		hoursAgo === 0 ? LAST_12H_COUNTS[hoursAgo] - 1 : LAST_12H_COUNTS[hoursAgo];
	for (let slot = 0; slot < countInHour; slot += 1) {
		const minuteOffset = Math.floor(((slot + 1) * 52) / (countInHour + 1)) + 4;
		const ageMs =
			hoursAgo * MILLISECONDS_PER_HOUR + minuteOffset * MILLISECONDS_PER_MINUTE;
		const status =
			RECENT_STATUS_CYCLE[blueprints.length % RECENT_STATUS_CYCLE.length];
		blueprints.push({ ageMs, status });
	}
}

// Fill 12h to 24h ago (16 requests)
for (let offset = 0; offset < PRIOR_12H_COUNTS.length; offset += 1) {
	const hoursAgo = 12 + offset;
	const countInHour = PRIOR_12H_COUNTS[offset];
	for (let slot = 0; slot < countInHour; slot += 1) {
		const minuteOffset = 15 + slot * 22;
		const ageMs =
			hoursAgo * MILLISECONDS_PER_HOUR + minuteOffset * MILLISECONDS_PER_MINUTE;
		const status =
			HISTORICAL_STATUS_CYCLE[
				blueprints.length % HISTORICAL_STATUS_CYCLE.length
			];
		blueprints.push({ ageMs, status });
	}
}

// Fill days 2 to 6 ago (20 requests)
for (let dayIndex = 0; dayIndex < PRIOR_DAYS_COUNTS.length; dayIndex += 1) {
	const daysAgo = dayIndex + 1;
	const countInDay = PRIOR_DAYS_COUNTS[dayIndex];
	for (let slot = 0; slot < countInDay; slot += 1) {
		const hourOffset = 2 + slot * 4;
		const ageMs =
			daysAgo * MILLISECONDS_PER_DAY +
			hourOffset * MILLISECONDS_PER_HOUR +
			12 * MILLISECONDS_PER_MINUTE;
		const status =
			HISTORICAL_STATUS_CYCLE[
				blueprints.length % HISTORICAL_STATUS_CYCLE.length
			];
		blueprints.push({ ageMs, status });
	}
}

const requestRows = blueprints.map(
	(blueprint, index): typeof requests.$inferInsert => {
		const firstName = firstNames[index % firstNames.length];
		const lastName =
			lastNames[Math.floor(index / firstNames.length) % lastNames.length];
		const createdAt = new Date(now.getTime() - blueprint.ageMs);
		const assignmentDelayMs =
			(70 + ((index * 29) % 140)) * MILLISECONDS_PER_SECOND;
		const updatedAt =
			blueprint.status === "pending"
				? createdAt
				: new Date(createdAt.getTime() + assignmentDelayMs);

		return {
			id:
				index === 0
					? demoPendingRequestId
					: `REQ-${FIRST_REQUEST_NUMBER + index}`,
			customerName: `${firstName} ${lastName}`,
			status: blueprint.status,
			providerId:
				blueprint.status === "accepted" || blueprint.status === "completed"
					? providerRows[index % providerRows.length].id
					: null,
			pickupLatitude: 37.752 + (index % 8) * 0.005,
			pickupLongitude: -122.448 + (index % 6) * 0.007,
			destinationLatitude: 37.792 - (index % 6) * 0.004,
			destinationLongitude: -122.402 - (index % 8) * 0.003,
			createdAt,
			updatedAt,
		};
	},
);

try {
	const credentials = await Promise.all(
		demoAccounts.map(async (demo) => ({
			id: `credential-${demo.id}`,
			accountId: demo.id,
			userId: demo.id,
			providerId: "credential",
			password: await hashPassword(demoPassword),
			createdAt: now,
			updatedAt: now,
		})),
	);

	db.transaction((tx) => {
		tx.insert(user)
			.values(
				demoAccounts.map(({ id, name, email, role }) => ({
					id,
					name,
					email,
					role,
					emailVerified: true,
					createdAt: now,
					updatedAt: now,
				})),
			)
			.onConflictDoNothing({ target: user.id })
			.run();
		tx.insert(account)
			.values(credentials)
			.onConflictDoNothing({ target: account.id })
			.run();
		tx.insert(providers)
			.values(providerRows)
			.onConflictDoNothing({ target: providers.id })
			.run();
		tx.insert(requests)
			.values(requestRows)
			.onConflictDoNothing({ target: requests.id })
			.run();
	});

	console.log("Demo accounts, providers, and requests are ready.");
} finally {
	db.$client.close();
}
