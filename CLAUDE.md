# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with
code in this repository.

## After Every Change

```bash
deno fmt
deno task check
```

## Long-Running Work

For unattended or overnight execution, use `docs/claude-continuation.md` as the
operating prompt. Claude should keep moving through the current plan, verify
each phase, commit only verified work, and stop with `BLOCKED.md` only for true
external blockers.

## Commands

```bash
deno task dev          # Start Vite dev server (frontend HMR)
deno task start        # Serve the built Fresh app
deno task build        # Build frontend assets
deno task check        # fmt check + lint + type check
deno task test         # Run unit/integration tests
deno task e2e          # Run Playwright E2E tests
deno task migrate      # Run pending DB migrations
deno task migrate:status  # Show migration status
deno task seed         # Seed database
```

Run a single test file: `deno test -A tests/foo.test.ts`

## Architecture

**SAMS** — Sample and Order Management System. A Fresh 2.x + Deno app backed by
PostgreSQL (PG 18.4 in Docker).

### Route Groups

| Group         | Path                                | Purpose                      |
| ------------- | ----------------------------------- | ---------------------------- |
| `(auth)`      | `/login`, `/register`, `/logout`    | Unauthenticated auth pages   |
| `(dashboard)` | `/customers`, `/orders`, `/samples` | Staff-facing admin UI        |
| `portal`      | `/portal/*`                         | Customer self-service portal |
| `api/v1`      | `/api/v1/*`                         | JSON REST API                |

Each group has its own `_middleware.ts` for auth enforcement and a `_layout.tsx`
for UI shell.

### State / Context

`utils.ts` defines the global `State` interface (`requestId`, `user`, `session`)
and `define = createDefine<State>()`. All routes/middleware must import from
`utils.ts`, not re-define state.

### Database Layer (`lib/db/`)

- `pool.ts` — connection pool (reads `DATABASE_URL`)
- `query.ts` — tagged-template helpers: `query<T>`, `queryOne<T>`, `execute`
- `transaction.ts` — transaction wrapper
- `migrations/runner.ts` — file-based SQL migrations (`001_*.sql` … `008_*.sql`)

All DB access uses parameterized tagged-template literals — never
string-interpolated SQL.

### Domain Logic (`lib/domain/`)

Thin service layer per entity: `customer.ts`, `order.ts`, `sample.ts`. Each file
exposes typed CRUD + filter functions that call `query`/`queryOne` directly.
Domain types live in `lib/domain/types.ts`.

### Auth (`lib/auth/`)

- `session.ts` — create/get/delete DB-backed sessions (8h TTL); also
  `hasPermission` / `requirePermission`
- `rbac.ts` — permission check helpers (`resource:action` strings; `*` and
  `resource:*` wildcards)
- `middleware.ts` — reads `session_id` cookie, populates `ctx.state.user`
- `password.ts` — bcrypt wrappers
- `ratelimit.ts` — in-memory rate limiting

### Error Handling

`lib/errors.ts` exports `AppError` subclasses (`NotFoundError`,
`ValidationError`, `ForbiddenError`, `UnauthorizedError`, `ConflictError`). The
global middleware in `main.ts` catches these and returns structured JSON for API
routes or plain text for UI routes.

### Sample Lifecycle

Samples move through a defined status flow:
`registered → received → qc_pending → qc_passed/failed → in_storage → in_prep → sequencing → analysis → completed`.
Chain-of-custody events are tracked in the `custody_events` table. Barcodes are
scanned via `islands/BarcodeScanner.tsx` (client-side island).

## Environment Variables

`DATABASE_URL` is required at runtime. Use a `.env` file (loaded via
`@std/dotenv`) or set it in the shell.
