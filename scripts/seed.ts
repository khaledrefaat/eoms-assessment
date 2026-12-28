import { hashPassword } from "better-auth/crypto";
import { openDatabase } from "../lib/db/index.ts";
import { account, providers, requests, requestStatuses, user } from "../lib/db/schema.ts";
import { demoAccounts, demoPassword, demoPendingRequestId } from "../lib/demo.ts";

const db = openDatabase();
const now = new Date();

const providerNames = ["Marcus Vance", "Priya Nair", "Carlos Mendez", "Hannah Kim", "Devon Brooks", "Sam Rivera"];
const providerRows = providerNames.map((name, index): typeof providers.$inferInsert => ({
  id: `PRO-${index + 1}`,
  name,
  status: index % 2 === 0 ? "available" : "en_route",
  latitude: 37.77 + index * 0.003,
  longitude: -122.43 + index * 0.004,
  locationUpdatedAt: new Date(now.getTime() - (index === 2 ? 360_000 : index * 5000)),
}));

const firstNames = ["Alex", "Blair", "Cameron", "Drew", "Emery", "Finley", "Harper", "Jules"];
const lastNames = ["Bennett", "Chen", "Diaz", "Patel"];
const requestRows = firstNames.flatMap((firstName, firstIndex) =>
  lastNames.map((lastName, lastIndex): typeof requests.$inferInsert => {
    const index = firstIndex * lastNames.length + lastIndex;
    const status = requestStatuses[(firstIndex + lastIndex) % requestStatuses.length];
    const createdAt = new Date(now.getTime() - (index + 1) * 20 * 60_000);

    return {
      id: index === 0 ? demoPendingRequestId : `REQ-${1001 + index}`,
      customerName: `${firstName} ${lastName}`,
      status,
      providerId: status === "accepted" || status === "completed" ? providerRows[index % providerRows.length].id : null,
      pickupLatitude: 37.75 + firstIndex * 0.006,
      pickupLongitude: -122.45 + lastIndex * 0.009,
      destinationLatitude: 37.79 - lastIndex * 0.005,
      destinationLongitude: -122.40 - firstIndex * 0.004,
      createdAt,
      updatedAt: status === "pending" ? createdAt : new Date(createdAt.getTime() + 5 * 60_000),
    };
  }),
);

try {
  const credentials = await Promise.all(demoAccounts.map(async (demo) => ({
    id: `credential-${demo.id}`,
    accountId: demo.id,
    userId: demo.id,
    providerId: "credential",
    password: await hashPassword(demoPassword),
    createdAt: now,
    updatedAt: now,
  })));

  db.transaction((tx) => {
    tx.insert(user).values(demoAccounts.map(({ id, name, email, role }) => ({
      id, name, email, role, emailVerified: true, createdAt: now, updatedAt: now,
    }))).onConflictDoNothing({ target: user.id }).run();
    tx.insert(account).values(credentials).onConflictDoNothing({ target: account.id }).run();
    tx.insert(providers).values(providerRows).onConflictDoNothing({ target: providers.id }).run();
    tx.insert(requests).values(requestRows).onConflictDoNothing({ target: requests.id }).run();
  });

  console.log("Demo accounts, providers, and requests are ready.");
} finally {
  db.$client.close();
}
