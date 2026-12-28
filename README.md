# MetroDispatch

MetroDispatch is a local service request operations dashboard. It uses Next.js, Better Auth, Drizzle, and SQLite.

## Local setup

Use Node.js 22 or later and the pnpm version specified in package.json.

```bash
pnpm install
cp .env.example .env.local
```

Generate a secret with `openssl rand -hex 32` and put it in `BETTER_AUTH_SECRET` in `.env.local`. The example uses the local SQLite file `data/metrodispatch.sqlite` and `http://localhost:3000`. Set `BETTER_AUTH_URL` to the origin you actually open in the browser.

```bash
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Open [MetroDispatch](http://localhost:3000). The sign-in screen can fill either demo account. Both use the synthetic password `MetroDispatch-Demo-2026`.

| Role | Email |
| --- | --- |
| Operations Admin | `admin@metrodispatch.test` |
| Read-only Viewer | `viewer@metrodispatch.test` |

The seed adds 32 synthetic requests and six providers. Re-running it preserves existing records and their current statuses. On a fresh database, request `REQ-1001` is pending and reserved for manual cancellation. The SQLite file and local environment are ignored by Git.

## Development checks

- `pnpm db:generate` creates a migration after editing the Drizzle schema. Review the generated SQL before running `pnpm db:migrate`.
- `pnpm lint` checks the source.
- `pnpm exec tsc --noEmit` checks TypeScript.
- `pnpm build` creates a production build.

## Authentication

Better Auth provides sign-in, session lookup, and sign-out at `POST /api/auth/sign-in/email`, `GET /api/auth/get-session`, and `POST /api/auth/sign-out`. Public registration is disabled. The local seed command provisions credential accounts and assigns roles on the server. The dashboard reads the session from the request before rendering account information. Use this demo data and credentials only in a local environment.

Codex assisted with the database schema, migrations, seed data, and sign-in implementation and verification.
