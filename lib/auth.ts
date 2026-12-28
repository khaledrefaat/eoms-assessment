import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { z } from "zod";
import * as schema from "./db/auth-schema.ts";
import { openDatabase } from "./db/index.ts";

const authEnv = z.object({
	BETTER_AUTH_URL: z.url({ protocol: /^https?$/ }),
	BETTER_AUTH_SECRET: z
		.string()
		.min(32)
		.refine(
			(secret) =>
				secret !== "replace-with-a-generated-secret-at-least-32-characters",
			"Generate a local Better Auth secret.",
		),
});

function createAuth() {
	const { BETTER_AUTH_SECRET, BETTER_AUTH_URL } = authEnv.parse(process.env);

	return betterAuth({
		appName: "MetroDispatch",
		baseURL: BETTER_AUTH_URL,
		secret: BETTER_AUTH_SECRET,
		database: drizzleAdapter(openDatabase(), { provider: "sqlite", schema }),
		emailAndPassword: {
			enabled: true,
			disableSignUp: true,
		},
		user: {
			additionalFields: {
				role: {
					type: ["admin", "viewer"],
					defaultValue: "viewer",
					input: false,
					required: true,
				},
			},
		},
	});
}

let auth: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
	return (auth ??= createAuth());
}
