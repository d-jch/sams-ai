# Development Baseline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use
> superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use
> checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make repository checks, builds, PostgreSQL integration tests, and
Playwright E2E tests repeatable.

**Architecture:** Keep the application gate independent from test-only
Playwright types, launch npm tools explicitly through Deno, and provide an
isolated Docker PostgreSQL service for database-backed verification. Commit
after each independently useful green baseline.

**Tech Stack:** Deno 2.8, Fresh 2, Vite 7, Playwright, PostgreSQL 18, Docker
Compose

---

### Task 1: Application Check And Build

**Files:**

- Modify: `deno.json`
- Modify: `islands/BarcodeScanner.tsx`
- Format: `AGENTS.md`

- [ ] **Step 1: Reproduce the current failures**

Run:

```powershell
deno task check
deno task build
```

Expected: formatting or type errors from the broad `deno check`, and
`vite: command not found`.

- [ ] **Step 2: Isolate the application type-check**

Change the application check to:

```json
"check": "deno fmt --check . && deno lint . && deno check main.ts"
```

- [ ] **Step 3: Launch Vite explicitly through Deno**

Use:

```json
"dev": "deno run -A npm:vite@^7.1.3",
"build": "deno run -A npm:vite@^7.1.3 build"
```

- [ ] **Step 4: Fix the remaining application type error**

Give the barcode scanner's received sample collection an explicit sample type so
the render callback parameter is inferred.

- [ ] **Step 5: Format and verify**

Run:

```powershell
deno fmt
deno task check
deno task build
```

Expected: all commands exit successfully.

- [ ] **Step 6: Commit**

```powershell
git add AGENTS.md deno.json islands/BarcodeScanner.tsx deno.lock
git commit -m "build: restore application quality gates"
```

### Task 2: Isolated PostgreSQL Integration Baseline

**Files:**

- Create: `docker-compose.test.yml`
- Modify: `deno.json`
- Modify if a reproduced failure requires it:
  `tests/integration/portal-order-flow.test.ts`

- [ ] **Step 1: Add the isolated database service**

Create a PostgreSQL 18 service with database/user/password `sams_test`, host
port `55432`, a health check using `pg_isready`, and a named test-data volume.

- [ ] **Step 2: Add a focused integration task**

Add:

```json
"test:integration": "deno test -A tests/integration"
```

Keep `test` as the repository-wide Deno test command for compatibility.

- [ ] **Step 3: Start the database and apply migrations**

Run:

```powershell
docker compose -f docker-compose.test.yml up -d
$env:DATABASE_URL = "postgres://sams_test:sams_test@localhost:55432/sams_test"
deno task migrate
deno task migrate:status
```

Expected: migrations `001` through `009` are applied.

- [ ] **Step 4: Run the integration test**

Run:

```powershell
deno task test:integration
```

Expected: the portal submit/revoke/receipt boundary test passes. If it fails,
fix only the reproduced database or cleanup defect and rerun.

- [ ] **Step 5: Commit**

```powershell
git add docker-compose.test.yml deno.json deno.lock tests/integration
git commit -m "test: add isolated postgres integration baseline"
```

### Task 3: Playwright Discovery And E2E Baseline

**Files:**

- Modify: `deno.json`
- Modify: `playwright.config.ts`
- Modify if failures are reproduced: `tests/e2e/**/*.spec.ts`
- Modify if failures are reproduced: `tests/pages/*.ts`

- [ ] **Step 1: Add a Playwright discovery gate**

Add:

```json
"e2e:list": "deno run -A --node-modules-dir=auto npm:@playwright/test@^1.52.0 test --list"
```

Pin the same Playwright range in `e2e` and `e2e:install`.

- [ ] **Step 2: Verify configuration and test discovery**

Run:

```powershell
deno task e2e:list
```

Expected: four E2E tests are listed without config or import errors.

- [ ] **Step 3: Install Chromium if required**

Run:

```powershell
deno task e2e:install
```

- [ ] **Step 4: Run E2E against the isolated database**

With the test `DATABASE_URL` still set, run:

```powershell
deno task e2e
```

Expected: authentication and portal Sanger workflows pass. Fix only failures
reproduced by this run.

- [ ] **Step 5: Commit**

```powershell
git add deno.json deno.lock playwright.config.ts tests/e2e tests/pages
git commit -m "test: stabilize playwright e2e baseline"
```

### Task 4: Final Verification

**Files:**

- Modify only files required by fresh verification failures.

- [ ] **Step 1: Run every repository gate**

```powershell
deno fmt
deno task check
deno task build
deno task migrate:status
deno task test:integration
deno task e2e:list
deno task e2e
```

- [ ] **Step 2: Review repository state**

```powershell
git status --short
git log -5 --oneline
```

Expected: only deliberately uncommitted generated artifacts may remain, and they
must be ignored or excluded from commits.

- [ ] **Step 3: Commit any verification-only correction**

Use a narrowly scoped message describing the actual correction. Do not create an
empty completion commit.
