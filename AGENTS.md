<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->


## MetroDispatch

MetroDispatch is the service request operations dashboard for assessment FE-ASMT-001. Use pnpm with Next.js App Router, React, TypeScript, Tailwind, shadcn/ui (Radix), TanStack Query and Table, and SQLite through Drizzle and Better Auth. Validate external inputs with Zod.

## Project structure

- Keep public sign-in under `app/(auth)` and signed-in pages under `app/(operations)`. The operations layout owns the shared header, sidebar, and account footer. The Requests page is served at `/dashboard`.
- Colocate UI and Server Actions in `_components` and `_actions` within the route or group that uses them. Keep shared UI primitives in `components/ui`, route handlers in `app/api`, and database access in `lib/db`.
- Use the existing shadcn primitives and semantic Tailwind tokens. Put fixed styling in classes. Reuse a named value when the API, input, or loading state must agree, such as the search limit or default page size.
- Avoid using array indices as React `key` props. Use stable domain, entity, or column identifiers, and explicit slot IDs for static skeleton placeholders.

## Auth and loading

- Use Server Actions and `useActionState` for sign-in and sign-out. Route both through the shared Better Auth HTTP helper to preserve its request checks and apply its response cookies.
- Treat `proxy.ts` as an early redirect for dashboard requests without a session cookie. Verify the actual session near protected content and in each protected API handler. API requests with a missing or invalid session should receive `401`.
- Keep request-time session reads behind Suspense with Cache Components enabled. Let the shell render independently. The dashboard uses one protected content component, with separate loading and error states for the summary and table.

## Request data and demo

- Use TanStack Query for fetching, retrying, and refreshing dashboard data. Use TanStack Table in manual mode with URL-backed filters and pagination. Apply search, sorting, and pagination in SQLite before returning results through the API.
- Keep previous results and their page label visible while a new page or filter loads. Disable pagination during that transition. Reserve skeletons for initial loading and derive their dimensions from the table configuration.
- Use synthetic data and keep local secrets and SQLite files out of Git. Keep the seed repeatable and use `REQ-1001` as the known pending request on a fresh database. Keep that fixture available for manual cancellation when adding the simulator.

## Verification and delivery order

- Run `pnpm lint` and `pnpm exec tsc --noEmit`. After moving routes, run `pnpm exec next typegen` before type checking. Use `pnpm build` to verify production behavior where possible.
- Verify migration and seed changes against a temporary SQLite database. For auth and dashboard changes, check both demo roles and signed-out access.
- Finish Inspect and admin-only cancellation before live operations. Add CI at the end, after the local checks and required tests are working.
