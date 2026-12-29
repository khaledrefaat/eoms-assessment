# MetroDispatch — Service Request Operations Dashboard

MetroDispatch is an operations dashboard built for **FE-ASMT-001** using **Next.js (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS**, **shadcn/ui (Radix)**, **TanStack Query**, **TanStack Table**, **Leaflet**, **Drizzle ORM (SQLite)**, **Better Auth**, and **Zod**.

## Features

### Core Requirements
- **Role-based demo authentication**: Seeded **Operations Admin** and **Read-only Viewer** accounts via Better Auth Server Actions, protected routes (`proxy.ts` + server-side `requireSession()`), and automatic redirect on expired (`401`) sessions.
- **Dashboard & Request List (`/dashboard`)**: Live summary cards (`Pending`, `Accepted`, `Completed`, `Cancelled`), searchable/sortable/status-filterable table with SQLite-side pagination, URL-backed filter state, `keepPreviousData` transitions, and loading/empty/error/retry states.
- **Request Details & Admin Cancellation**: On-demand Inspect `Sheet` displaying pickup/destination coordinates, assigned provider, status, and timestamps. Operations Admins can cancel `Pending` requests via an `AlertDialog` confirmation with repeat-submission protection, atomic conflict (`409`) handling, and live cache updates.
- **Live Operations (`/live`)**: Interactive Leaflet map and searchable provider list displaying six seeded providers with status badges, coordinates, relative update ages, stale-location detection (`>5m`), live updates without page reload, duplicate/out-of-order event rejection, and disconnect/reconnect API resynchronization.

### Optional Enhancements Implemented
- **WebSocket transport** (`server.ts` + `ws`) on `/api/live/ws` with Better Auth + Origin upgrade verification and automatic SSE (`/api/live/events`) fallback when the initial WebSocket connection fails or two WebSocket reconnect attempts fail.
- **Marker clustering** (`leaflet.markercluster`) with custom cluster badges and automatic cluster expansion when selecting a provider from the list.
- **Live analytics charts** (`recharts` + shadcn `ChartContainer`) on `/dashboard`: stacked **Request volume by current status** (`12h` / `24h` / `7d`) and **Status distribution** donut, updated automatically from the summary query. Creation-time buckets use UTC and current request statuses; these are not historical status transitions or SLA measurements.
- **Safe CSV export** (`GET /api/requests/export`) exporting up to 1,000 filtered requests with RFC-4180 quoting and spreadsheet formula-injection neutralization.
- **Docker support** (`Dockerfile` + `docker-compose.yml`) using a `node:22-slim` image with automatic SQLite migration + repeatable seed on startup.
- **GitHub Actions CI** (`.github/workflows/ci.yml`) running typegen, lint, TypeScript, Vitest, production build, and Playwright E2E tests.

---

## Local Setup

### Prerequisites
- **Node.js 22+**
- **pnpm 12** (see `packageManager` in `package.json`)

### Installation & Database Seed

```bash
pnpm install --frozen-lockfile
cp .env.example .env.local
```

Generate a local secret with `openssl rand -hex 32` and set `BETTER_AUTH_SECRET` in `.env.local`. Keep `BETTER_AUTH_URL` aligned with the origin you open in the browser (default `http://localhost:3000`).

```bash
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Open `http://localhost:3000` (redirects to `/dashboard`, or `/sign-in` when signed out).

> **Dev server modes:** `pnpm dev` starts the single-port custom server (`server.ts`) providing Next.js + WebSocket (`/api/live/ws`). `pnpm dev:next` runs stock `next dev`, and the client automatically falls back to SSE (`/api/live/events`).

### Running with Docker (Optional)

```bash
docker compose up --build
```

This builds the production image, applies Drizzle migrations, seeds the demo SQLite database (persisted in the `metrodispatch-data` volume), and serves MetroDispatch with WebSocket support at `http://localhost:3000`. Compose includes a public local-demo signing secret so this command works immediately. For any shared deployment, set `BETTER_AUTH_SECRET` in the shell or Compose `.env` file (or pass `docker compose --env-file .env.local up --build`); never use the demo signing secret there.

### Demo Accounts & Fixtures

Both seeded accounts use the synthetic password **`MetroDispatch-Demo-2026`** (one-click fill buttons are available on `/sign-in`):

| Role | Email | Permissions |
| --- | --- | --- |
| **Operations Admin** | `admin@metrodispatch.test` | View dashboard, inspect requests, monitor live providers, cancel pending requests |
| **Read-only Viewer** | `viewer@metrodispatch.test` | View dashboard, inspect requests, monitor live providers (`403` on cancel API) |

- **84 synthetic requests** distributed across the last 7 days and all 4 statuses; **`REQ-1001`** is seeded as the newest `pending` request and explicitly excluded from simulator mutations so manual Admin cancellation is always available on a fresh database.
- **6 synthetic providers**; **`Carlos Mendez` (`PRO-3`)** is seeded 6 minutes stale and excluded from simulator movement so stale-location indicators (`>5m`) are immediately observable.
- `pnpm db:seed` is repeatable (`onConflictDoNothing`) and preserves existing records, including cancellations. It does not restore a used demo.
- The simulator adds one new pending request per accept/complete cycle (every 16 seconds at the default interval). Requests keep their IDs and history; new IDs are derived from SQLite so a server restart does not reuse them.

To restore the original 84 requests and test accounts, **stop the app**, then run:

```bash
pnpm db:reset
pnpm dev
```

`db:reset` deletes the configured `DATABASE_PATH` and its SQLite WAL/SHM sidecars, applies migrations, and seeds a fresh demo. This discards cancellations and sessions. It loads `.env.local` and respects an existing `DATABASE_PATH` environment override. Do not run it against a database you want to keep.

---

## Scripts & Testing

```bash
pnpm lint                   # ESLint
pnpm exec next typegen      # Regenerate Next.js route types
pnpm exec tsc --noEmit       # TypeScript check
pnpm test                   # Vitest API, DB, CSV & real-time resilience suites
pnpm test:e2e               # Playwright E2E suite against fresh seeded SQLite + production server.ts (includes build)
pnpm build                  # Production build
pnpm start                  # Start production server (Next.js + WebSocket)
```

*(For first-time Playwright runs on a new machine, run `pnpm exec playwright install chromium`.)*

Browser tests use a separate temporary SQLite database, and pace sign-ins to respect Better Auth’s production rate limit. Query failures expose a manual **Retry** action; automatic retries are disabled to keep that recovery behavior explicit.

### Test Coverage Summary
- `tests/database-reset.test.ts` — Temporary database reset, idempotent seed preservation, fixture restoration, and isolation from unrelated files.
- `tests/requests-list.test.ts` — `GET /api/requests` auth (`401`), invalid filters (`400`), status/search filtering (including escaped `LIKE` wildcards), sorting, disjoint pagination, and CSV export/formula escaping.
- `tests/requests-api.test.ts` — `GET /api/requests/:id` & `POST /api/requests/:id/cancel` for signed-out (`401`), admin & viewer inspection, unknown (`404`), viewer rejection (`403`), untrusted/missing origin rejection (`403`), successful admin cancel + summary updates, and competing/repeated cancellation (`200` + `409`).
- `tests/providers-api.test.ts` — `GET /api/providers` auth (`401`), both roles (`200`), 6 seeded providers, `Carlos Mendez` stale fixture, and 5-minute stale threshold boundary.
- `tests/live-simulator.test.ts` & `tests/live-resilience.test.ts` — SQLite-synced deterministic simulation, `REQ-1001` & stale provider preservation, duplicate/out-of-order/outdated event rejection, reconnect tracker reset, and WebSocket upgrade `403`/`401`/`200` authorization.
- `tests/live-cache.test.ts` — Authoritative detail refetches, duplicate/older event rejection, delayed provider snapshot reconciliation, and filtered-page membership after request transitions.
- `tests/live-transport.test.ts` — Rejected-handshake session checks, network outages, bounded auth checks, WebSocket-to-SSE fallback after reconnect failures, single SSE readiness notifications, and stale async-result cleanup.
- `tests/live-stream-session.test.ts` — Periodic database session validation, expiry/revocation handling, and timer cleanup after disconnect.
- `e2e/cross-client-cancellation.spec.ts` — Independent admin/viewer contexts, cancellation frame delivery and open detail/table/summary updates over both WebSocket and forced SSE fallback.
- `e2e/session-and-permissions.spec.ts` — Viewer UI/API restrictions, sign-out, signed-out protection, real SQLite session expiry, invalid cookies, redirect after a `401` refetch, open WebSocket/SSE expiry or revocation with a sign-in redirect, and revocation while disconnected followed by reconnect.
- `e2e/inspect-and-cancel.spec.ts` — Admin sign-in → inspect `REQ-1001` → confirm cancellation → verify sheet, table row, and summary counts update without reload; a delayed background detail response cannot undo a successful cancellation.
- `e2e/requests-filtering-recovery.spec.ts` — Pagination, status/search filtering, URL persistence across reload, and simulated HTTP `500` error recovery via **Retry**.
- `e2e/provider-labels.spec.ts` — Operational status remains visible with stale locations, and marker title/accessibility labels follow status and freshness changes.
- `e2e/live-operations.spec.ts` — Viewer sign-in → `/live` → verify `Connected · WS`, 6 providers, stale badge, filter/selection, live coordinate update without reload, `Disconnect` → `Reconnect` API resync, and SSE fallback after a previously successful WebSocket becomes unavailable; map centering remains correct after sidebar collapse and expansion.

---

## Architecture & API Reference

### Route Handlers & Transport
| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/sign-in/email` | Better Auth credential sign-in (invoked via Server Action) |
| `GET` | `/api/auth/get-session` | Retrieve current authenticated user and role |
| `POST` | `/api/auth/sign-out` | End session (invoked via Server Action) |
| `GET` | `/api/requests` | Search, status-filter, sort, and paginate requests in SQLite |
| `GET` | `/api/requests/summary` | Aggregate counts across all four request statuses |
| `GET` | `/api/requests/export` | Export filtered requests as RFC-4180 CSV |
| `GET` | `/api/requests/:id` | Retrieve full request details, coordinates, provider, and timestamps |
| `POST` | `/api/requests/:id/cancel` | Admin-only atomic cancellation of a `pending` request |
| `GET` | `/api/providers` | Retrieve provider status, latest coordinates, and active assigned request |
| `WS` | `/api/live/ws` | Authenticated WebSocket stream of simulated provider & request events |
| `GET` | `/api/live/events` | Authenticated SSE fallback stream |

### Component Organization
- `dashboard/_components/requests-table/` owns table columns, filters, toolbar, pagination, and loading states.
- `dashboard/_components/request-detail-sheet/` owns request details and cancellation confirmation.
- `dashboard/_components/request-charts/` separates the volume chart, distribution chart, and shared palette.
- `live/_components/provider-map/` keeps the Leaflet lifecycle together, with separate marker icons and selected-provider UI.
- `_components/live-sync/` separates connection lifecycle, transport, and query-cache updates; `lib/live-stream-session.ts` provides the shared server-side session watcher.

### Real-Time Synchronization
- **Server-synced deterministic simulator (`lib/live-simulator.ts`, `lib/live-simulator-hub.ts`)**: Runs only while at least one authenticated client is subscribed. Each new request, provider move, and non-`REQ-1001` request transition (`pending` → `accepted` → `completed`) is committed to SQLite *before* broadcasting a Zod-typed event (`eventId`, `sequence`, `timestamp`, `entityType`, `entityId`, `payload`).
- **Admin cancellation broadcasts**: A successful cancellation is published after the database transaction commits, through the same hub and sequence allocator as simulation events. Rejected cancellations emit no event.
- **Client reconciliation (`lib/live-events.ts`, `LiveSyncProvider`)**: Tracks seen `eventId`s (bounded set) and per-entity `{ lastSequence, lastTimestampMs }` watermarks so duplicate, lower-sequence, or older-timestamp events never overwrite newer state. Updates TanStack Query caches (`["providers"]`, `["requests", "list"]`, `["requests", "detail", id]`, `["requests", "summary"]`) across both `/live` and `/dashboard` without page reloads. Request events invalidate their detail, list, and summary queries. Lists are refetched rather than patched, keeping filtering, ordering, totals, and pagination authoritative in SQLite. Provider snapshots retain any newer cached telemetry by `locationUpdatedAt`, and older provider events cannot overwrite it. Provider events also invalidate details referencing that provider, so joined provider status comes from the API rather than a client guess.
- **Reconnect & stale handling**: Failed connections check the session endpoint: an expired session redirects to sign-in, while network failures remain retryable. SSE uses the server ready event once per connection. Provider availability and location freshness are displayed separately. Drops trigger exponential-backoff reconnect (`1s → 8s`). On reconnect, event watermarks reset and authoritative API queries are invalidated to resync any missed updates. Providers older than `5 minutes` are flagged as **Stale location** in both the list and map markers.

---

## Security Decisions & Production Hardening

- **Session Cookies**: Better Auth stores session tokens in `HttpOnly` cookies (never exposed to client JavaScript). In production behind HTTPS, cookies should enforce `Secure`, `SameSite=Lax` (or `Strict` where cross-site links aren't required), `__Host-` cookie prefixing, short session lifetimes with sliding expiration/rotation, and server-side session revocation on role change or sign-out.
- **CSRF Protection**:
  - Sign-in and sign-out route through Better Auth's HTTP handler (`lib/auth-action-request.ts`) so its built-in origin and rate-limit checks run.
  - State-changing `POST /api/requests/:id/cancel` and WebSocket upgrades (`/api/live/ws`) explicitly validate `Origin` (or same-origin `Referer`) against the configured application origin (`lib/origin.ts`, `lib/live-ws-auth.ts`), rejecting untrusted or missing origins with `403`.
  - In production, pair `SameSite` cookies and strict `Origin` allow-listing with trusted reverse-proxy header configuration (`X-Forwarded-Host`/`X-Forwarded-Proto`) and synchronizer/double-submit CSRF tokens for any non-JSON form endpoints.
- **Backend Authorization**:
  - `proxy.ts` provides only an early cookie-presence redirect for UX; every protected Server Component (`requireSession()`) and API Route Handler (`getCurrentSession()`) independently verifies the session on the server (`401` on missing/expired session).
  - User roles (`admin` / `viewer`) are server-owned (`input: false` in Better Auth) and public registration is disabled.
  - `POST /api/requests/:id/cancel` enforces `session.user.role === "admin"` (`403` for viewers) and executes a single conditional SQLite update (`WHERE id = ? AND status = 'pending'`) inside a transaction to prevent TOCTOU race conditions (returning `409` on competing or repeated cancellations).
- **Secrets & Data Hygiene**: The public synthetic demo password is intentionally included in the sign-in form for one-click account filling and documented above. It is not a production credential. The actual Better Auth signing secret stays server-side; `.env.local` and `data/*.sqlite` are excluded from Git via `.gitignore`, and CSV exports neutralize formula-injection prefixes.

---

## AI Tool Disclosure, Assumptions & Known Limitations

### AI-Assisted Development Disclosure
- **Codex** assisted with the initial SQLite schema, Drizzle migrations, seed script, Better Auth sign-in/sign-out setup, and initial requests dashboard implementation. It also reviewed the assessment/report and implemented sustained simulation, database reset, cancellation broadcasts, authoritative detail refreshes, analytics corrections, provider snapshot reconciliation, live stream session revalidation, component organization, and additional automated coverage.
- **Antigravity (Gemini)** assisted with code review, table component refactoring, Inspect & Cancel API/UI implementation, Live Operations (Leaflet map, simulator, WebSocket transport, marker clustering), dashboard chart, CSV export, Vitest & Playwright test suites, documentation, and CI setup.
- **Claude Opus** provided the review report used to prioritize the final fixes.
- Automated checks and local review support the implementation; the applicant must understand and be able to explain the submitted code.

### Assumptions & Known Limitations
- **Local single-node scope**: Uses local SQLite (`better-sqlite3` in WAL mode) and an in-memory `LiveSimulatorHub`. A multi-instance production deployment would replace SQLite with PostgreSQL and fan out WebSocket events via Redis Pub/Sub or a managed message broker.
- **Synthetic telemetry & tiles**: Provider movement is deterministic around San Francisco coordinates rather than real GPS streams, and map tiles load from public OpenStreetMap tile servers (requiring internet access for background map imagery; markers and controls remain functional offline).
- **Export cap**: CSV export is capped at 1,000 filtered rows in memory; larger production datasets should stream rows directly from the database.

- **Stream session lifetime**: WebSocket/SSE connections revalidate their database session every 20 seconds without refreshing it. Expired/revoked sessions close the stream and redirect the UI to sign-in; validation failures also close the stream. Revocation can therefore take up to one validation interval (plus query time) to reach an already-open connection. Protected APIs validate every request.
- **WebSocket heartbeat**: The demo sends keepalive pings but does not yet enforce a missing-pong deadline. Explicit connection failures reconnect automatically; silent half-open connections can take longer for the network stack to detect.
- **Demo growth**: Incoming requests accumulate while subscribers are connected. Use `db:reset` with the app stopped to restore the original dataset; archival and retention are outside this assessment.
