# Development Baseline Design

## Goal

Restore a repeatable development baseline before adding more SAMS business
features. A developer should be able to format, lint, type-check, build,
migrate, run integration tests, and run browser tests with documented commands.

## Boundaries

- Production type checking follows `main.ts` and its application dependency
  graph. Playwright files are not production dependencies.
- Playwright remains a development-only E2E runner and validates its own config
  when tests are listed or executed.
- PostgreSQL tests use an isolated Docker database on a dedicated host port.
- Existing portal behavior is preserved. This cycle fixes tooling and test
  reliability, not business workflows.
- Generated reports, local settings, and database data are not committed.

## Task Model

`deno task check` is the fast application quality gate:

1. `deno fmt --check .`
2. `deno lint .`
3. `deno check main.ts`

Separate tasks cover the slower or environment-dependent gates:

- `deno task build` builds Fresh/Vite assets.
- `deno task test:integration` runs PostgreSQL integration tests.
- `deno task e2e:list` validates Playwright discovery and configuration.
- `deno task e2e` runs browser tests.

Vite and Playwright commands are launched explicitly through Deno npm specifiers
so they do not depend on globally available package binaries.

## Test Database

`docker-compose.test.yml` defines PostgreSQL 18 with:

- a repository-specific container name;
- database and credentials used only by tests;
- a host port that does not conflict with a default local PostgreSQL server;
- a health check;
- a named volume that can be removed independently.

Commands pass `DATABASE_URL` explicitly to migrations, seed, integration tests,
and Playwright's web server. The application must never silently point E2E at a
developer's normal database.

## Verification

The baseline is complete only when these commands pass from a fresh shell:

```powershell
deno fmt
deno task check
deno task build
docker compose -f docker-compose.test.yml up -d
$env:DATABASE_URL = "postgres://sams_test:sams_test@localhost:55432/sams_test"
deno task migrate
deno task test:integration
deno task e2e:list
deno task e2e
```

Database-dependent failures caused by application behavior must be fixed in this
cycle. New product behavior is deferred.
