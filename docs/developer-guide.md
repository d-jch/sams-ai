# SAMS Developer Guide

## Quick Start

### Prerequisites

- Deno (latest)
- Docker (for PostgreSQL)
- Node.js (for Playwright E2E tests)

### Setup

```bash
# Start PostgreSQL
docker run -d --name sams-postgres \
  -e POSTGRES_DB=lims \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=test \
  -p 5432:5432 \
  postgres:18

# Set environment
export DATABASE_URL="postgres://postgres:test@localhost:5432/lims"

# Run migrations
deno task migrate

# Seed initial data (roles + admin user)
deno task seed

# Start dev server
deno task dev
```

Default admin login: `admin` / password shown by seed script.

### Commands

```bash
deno task dev              # Vite dev server with HMR (port 5173)
deno task start            # Production server (built Fresh app)
deno task build            # Build frontend assets
deno task check            # fmt check + lint + type check
deno task test             # Unit + integration tests
deno task e2e              # Playwright E2E tests
deno task migrate          # Run pending DB migrations
deno task migrate:status   # Show migration status
deno task seed             # Seed roles + admin user
deno task create-user      # Create user (interactive CLI)
```

Run a single test: `deno test -A tests/foo.test.ts`

---

## Architecture

### Directory Structure

```
sams-ai/
├── main.ts                 # App entry: error handlers, middleware, route loading
├── utils.ts                # State interface, define() helper
├── client.ts               # Client entry (imports CSS)
├── vite.config.ts          # Vite + Fresh + Tailwind
├── deno.json               # Tasks, imports, compiler options
├── routes/                 # File-based routing (Fresh 2)
│   ├── _app.tsx            # Root HTML shell
│   ├── (auth)/             # Login, register, logout
│   ├── (dashboard)/        # Staff admin UI
│   ├── portal/             # Customer self-service
│   └── api/v1/             # JSON REST API
├── islands/                # Interactive Preact components (client-hydrated)
├── components/             # Server-rendered Preact components
├── lib/                    # Shared library code
│   ├── auth/               # Session, RBAC, middleware, password, rate limiting
│   ├── db/                 # Pool, query helpers, transactions, migrations
│   ├── domain/             # Business logic per entity
│   ├── http/               # Security (CSRF, CSP)
│   ├── storage/            # File storage abstraction (local, S3)
│   ├── errors.ts           # AppError hierarchy
│   ├── audit.ts            # Audit log writer
│   ├── barcode.ts          # Code 128B encoder + SVG renderer
│   ├── pagination.ts       # Pagination helpers
│   └── sanger_reactions.ts # Sanger reaction types + validation
├── tests/                  # Test suites
│   ├── unit/               # Fast, no DB
│   ├── integration/        # Requires DB
│   ├── e2e/                # Playwright browser tests
│   └── pages/              # Page objects for E2E
├── static/                 # Favicons, images, theme-init.js
└── assets/                 # styles.css (Tailwind + DaisyUI)
```

### Route Groups

| Group         | Path                                            | Middleware       | Layout                        | Auth          |
| ------------- | ----------------------------------------------- | ---------------- | ----------------------------- | ------------- |
| `(auth)`      | `/login`, `/register`, `/logout`                | None             | None (uses `_app.tsx`)        | None          |
| `(dashboard)` | `/samples`, `/orders`, `/customers`, `/admin/*` | `_middleware.ts` | `_layout.tsx` (Sidebar)       | RBAC          |
| `portal`      | `/portal/*`                                     | `_middleware.ts` | `_layout.tsx` (PortalSidebar) | Customer role |
| `api/v1`      | `/api/v1/*`                                     | `_middleware.ts` | None                          | `apiAuth`     |

### State / Context

`utils.ts` defines the global `State` interface:

```typescript
interface State {
  requestId?: string;
  user?: User; // populated by auth middleware
  session?: Session; // populated by auth middleware
}
```

All routes/middleware must import `define` from `utils.ts`.

### Database Layer

- `lib/db/pool.ts` — Connection pool (reads `DATABASE_URL`)
- `lib/db/query.ts` — Tagged-template helpers: `query<T>`, `queryOne<T>`,
  `execute`
- `lib/db/transaction.ts` — `withTransaction()` wrapper
- `lib/db/migrations/runner.ts` — File-based SQL migrations

**All DB access uses parameterized tagged-template literals. Never
string-interpolate SQL.**

### Domain Logic

Thin service layer per entity in `lib/domain/`:

- `customer.ts` — CRUD, soft delete, audit
- `order.ts` — CRUD, status transitions, portal order workflows
- `sample.ts` — CRUD, status transitions, custody chain, QC results
- `result.ts` — File upload/download, reaction management
- `user.ts` — User CRUD, role assignment, soft delete/restore
- `types.ts` — Shared TypeScript interfaces

### Auth System

- `lib/auth/session.ts` — create/get/delete sessions (8h TTL)
- `lib/auth/rbac.ts` — `hasPermission()`, `requirePermission()`
- `lib/auth/middleware.ts` — Cookie parsing, `authGuard`, `apiAuth`
- `lib/auth/password.ts` — PBKDF2 hash/verify (100k iterations)
- `lib/auth/ratelimit.ts` — In-memory rate limiting
- `lib/auth/access.ts` — Route-level permission mapping

### Error Handling

`lib/errors.ts` exports `AppError` subclasses:

- `NotFoundError` (404)
- `ValidationError` (400)
- `ForbiddenError` (403)
- `UnauthorizedError` (401)
- `ConflictError` (409)

Global error handlers in `main.ts` catch these and return structured JSON for
API routes or plain text for UI routes.

### Storage

`lib/storage/` provides a `StorageProvider` interface with two implementations:

- `LocalStorageProvider` — writes to `./uploads` (default)
- `S3StorageProvider` — S3-compatible storage with presigned URLs

Configured via `STORAGE_DRIVER` env var (`local` or `s3`).

---

## Sample Lifecycle

Samples move through a defined status flow:

```
draft → submitted → received → qc_pending → qc_passed/failed
  → in_storage → in_prep → sequencing → analysis → completed → archived → destroyed
```

Branching:

- `qc_failed` → `in_storage` or `destroyed`
- `in_storage` → `returned`

Chain-of-custody events are tracked in `sample_custody_events`.

---

## Frontend Patterns

### Fresh 2 Conventions

- `page()` returns data from handler to page component
- `define.handlers()` for route handlers
- `define.page()` for page components
- `define.middleware()` for middleware
- `define.layout()` for layouts
- `f-client-nav` for partial page navigation
- `<Partial name="body">` for view transitions

### Islands

Islands are interactive Preact components hydrated on the client. They live in
`islands/` and can be used in any page. Use islands for:

- Form interactions (SangerReactionTable, RegistrationForm)
- API calls (BarcodeScanner, OrderDeleteButton)
- Browser APIs (BarcodePrint, ThemeToggle)

### Components

Components are server-rendered only. They live in `components/` and include:

- `Sidebar` — admin navigation with RBAC filtering
- `PortalSidebar` — customer navigation
- `Pagination` — page navigation
- `StatusBadge` — status display with color coding

### Styling

- Tailwind CSS 4 via `@tailwindcss/vite`
- DaisyUI 5 for component library (buttons, cards, tables, alerts, badges)
- Custom CSS in `assets/styles.css`
- Dark theme by default (`data-theme="dark"`)
- Theme toggle persists to localStorage

---

## Testing

### Unit Tests (`tests/unit/`)

Fast tests, no database required. Test pure functions and configuration.

```bash
deno test -A tests/unit/
```

### Integration Tests (`tests/integration/`)

Require a running PostgreSQL instance. Test domain logic with real database
operations.

```bash
deno task test:integration
```

### E2E Tests (`tests/e2e/`)

Playwright browser tests. Require dev server running.

```bash
deno task e2e
```

### Writing Tests

- Use Deno's built-in `assertEquals` from `std/assert`
- Use page objects for E2E tests (see `tests/pages/`)
- Clean up database records in `finally` blocks
- Use `TEST_ADMIN_USER` / `TEST_ADMIN_PASS` env vars for E2E credentials

---

## Migrations

Migrations are numbered SQL files in `lib/db/migrations/`:

```
001_create_users.sql
002_create_customers.sql
...
013_result_permissions.sql
```

Run with `deno task migrate`. Check status with `deno task migrate:status`.

Migration runner creates a `schema_migrations` table to track applied versions.
Each migration runs in a transaction.

---

## Environment Variables

| Variable               | Required | Default                                        | Description                          |
| ---------------------- | -------- | ---------------------------------------------- | ------------------------------------ |
| `DATABASE_URL`         | Yes      | `postgres://postgres:test@localhost:5432/lims` | PostgreSQL connection string         |
| `DB_POOL_SIZE`         | No       | `20`                                           | Connection pool size                 |
| `DENO_ENV`             | No       | `development`                                  | `development` or `production`        |
| `CSRF_ORIGINS`         | Prod     | —                                              | Comma-separated allowed CSRF origins |
| `STORAGE_DRIVER`       | No       | `local`                                        | `local` or `s3`                      |
| `STORAGE_LOCAL_DIR`    | No       | `./uploads`                                    | Local file storage path              |
| `S3_BUCKET`            | If S3    | —                                              | S3 bucket name                       |
| `S3_ACCESS_KEY_ID`     | If S3    | —                                              | S3 access key                        |
| `S3_SECRET_ACCESS_KEY` | If S3    | —                                              | S3 secret key                        |
| `S3_ENDPOINT`          | No       | —                                              | Custom S3 endpoint                   |
| `S3_REGION`            | No       | `us-east-1`                                    | S3 region                            |
| `S3_FORCE_PATH_STYLE`  | No       | `false`                                        | Use path-style S3 URLs               |
| `SAMS_ADMIN_PASSWORD`  | Prod     | random                                         | Admin user password for seed         |
| `TEST_ADMIN_USER`      | E2E      | `admin`                                        | E2E test admin username              |
| `TEST_ADMIN_PASS`      | E2E      | `12345678`                                     | E2E test admin password              |
