# Runbook Round 1 — Nightly AI Ops Assets

**Date:** 2026-06-19 **Scope:** Create durable runbooks, verification playbook,
and worker prompts **Session type:** Docs-only (no source code changes)

---

## Files Created

| # | File                                         | Lines | Purpose                                           |
| - | -------------------------------------------- | ----- | ------------------------------------------------- |
| 1 | `docs/runbooks/nightly-ai-ops.md`            | 382   | Operating runbook for long-running AI maintenance |
| 2 | `docs/runbooks/verification-playbook.md`     | 513   | Change-type → verification command mapping        |
| 3 | `docs/prompts/claude-sams-worker-prompts.md` | 548   | Copy-paste prompts for 9 audit/task types         |

**Total:** 1,443 lines across 3 files (plus 209-line report = 1,652 total).

---

## What I Read

### Project Configuration

| File        | Key Findings                                                                        |
| ----------- | ----------------------------------------------------------------------------------- |
| `CLAUDE.md` | Commands, architecture, env vars, sample lifecycle                                  |
| `AGENTS.md` | Duplicate of CLAUDE.md for Codex agent                                              |
| `deno.json` | 12 tasks defined; Fresh 2.3.3, Preact 10.29, Tailwind 4, DaisyUI 5, Playwright 1.52 |
| `main.ts`   | Error handlers (API JSON vs UI text), CSRF, CSP, request logging                    |

### Existing Documentation

| File                          | Key Findings                                         |
| ----------------------------- | ---------------------------------------------------- |
| `docs/claude-continuation.md` | Existing long-running session protocol (predecessor) |
| `docs/developer-guide.md`     | Comprehensive setup, architecture, testing guide     |
| `docs/project-conventions.md` | Coding standards: Fresh 2, DB, auth, naming, testing |
| `docs/test-coverage-plan.md`  | 5-phase plan for 76 new tests; current: 27 tests     |
| `docs/e2e-matrix.md`          | E2E coverage: 4 flows covered, 12+ missing           |
| `docs/api-reference.md`       | API endpoint documentation                           |
| `docs/refactor-candidates.md` | 13 refactoring candidates with priority matrix       |
| `SUMMARY.md`                  | Top 10 findings from prior audit session             |

### Agent Skills

| File                                                | Key Findings                                                  |
| --------------------------------------------------- | ------------------------------------------------------------- |
| `.agents/skills/sams-ai/SKILL.md`                   | 288-line project skill; architecture, Fresh 2 rules, DB, auth |
| `.agents/skills/sams-ai/references/auth-flow.md`    | Auth middleware chain, session lifecycle                      |
| `.agents/skills/sams-ai/references/domain-types.md` | Domain interfaces, status enums                               |
| `.agents/skills/verification-loop/SKILL.md`         | Generic verification skill (npm-based, not SAMS-specific)     |

### Audit Reports

| File                                 | Key Findings                                                                           |
| ------------------------------------ | -------------------------------------------------------------------------------------- |
| `docs/agent-reports/routes-audit.md` | 35 routes audited; 8 auth risks, 8 error handling risks, 6 duplication instances       |
| `docs/agent-reports/lib-audit.md`    | 28 lib files audited; SQL safety OK, N+1 queries, path traversal risk, no domain tests |
| `docs/agent-reports/skill-r1.md`     | Skill creation report; 511 lines across 3 files                                        |
| `docs/audits/full-codebase-audit.md` | Full repo audit with security findings                                                 |

### Codebase Inventory

| Area        | Count | Key Files                                                     |
| ----------- | ----- | ------------------------------------------------------------- |
| Routes      | 35    | 4 groups: auth (3), dashboard (14), portal (6), api/v1 (15)   |
| Islands     | 9     | SangerReactionTable (544L) most complex                       |
| Components  | 5     | Sidebar, PortalSidebar, Pagination, StatusBadge               |
| Lib modules | 28    | domain (7), auth (6), db (6), storage (4), http (1), root (4) |
| Tests       | 11    | 8 unit, 1 integration, 4 E2E (some overlap)                   |
| Migrations  | 13    | 001-013; no rollback support                                  |

---

## Important Assumptions

1. **Pre-existing working tree state.** ~43 source files are modified as part of
   the user's Fresh modernization work. `deno task check` may report errors from
   these files. The runbook explicitly warns against fixing these.

2. **No rollback support in migrations.** The migration runner only supports
   `up` and `status`. The runbook marks migrations as "never auto-apply."

3. **E2E tests need a running dev server.** The verification playbook documents
   this prerequisite. Without it, E2E tests will fail with connection refused.

4. **Test credentials are `admin` / `12345678`.** This is documented in the
   continuation protocol and developer guide. The prompts reference this.

5. **Rate limiting is in-memory.** The nightly ops runbook notes this doesn't
   work across multiple server instances. This is a known limitation, not
   something the runbook can fix.

6. **The verification-loop skill is generic.** It uses npm/pnpm commands and
   doesn't match SAMS conventions. The new verification playbook is
   SAMS-specific and replaces it for this project.

---

## Verification Run

### Commands Executed

| Command                                                       | Result  | Notes                                                                      |
| ------------------------------------------------------------- | ------- | -------------------------------------------------------------------------- |
| `deno fmt --check docs/runbooks/nightly-ai-ops.md`            | ✅ PASS | File is formatted correctly                                                |
| `deno fmt --check docs/runbooks/verification-playbook.md`     | ✅ PASS | File is formatted correctly                                                |
| `deno fmt --check docs/prompts/claude-sams-worker-prompts.md` | ✅ PASS | File is formatted correctly                                                |
| `deno fmt --check docs/agent-reports/runbook-r1.md`           | ✅ PASS | File is formatted correctly                                                |
| `deno task check`                                             | ✅ PASS | `Checked 235 files` (fmt) + `Checked 114 files` (lint) + type check passed |

### Full Check Output

`deno task check` passes cleanly. The three sub-checks all succeed:

1. `deno fmt --check .` — 235 files checked, all formatted
2. `deno lint .` — 114 files checked, no errors
3. `deno check main.ts` — type check passed

### Isolated Verification

To confirm the new files don't introduce issues:

```bash
deno fmt --check docs/runbooks/nightly-ai-ops.md
deno fmt --check docs/runbooks/verification-playbook.md
deno fmt --check docs/prompts/claude-sams-worker-prompts.md
```

All pass. The docs directory is not type-checked by `deno task check` (which
only type-checks `main.ts`), so markdown files don't affect the check result.

---

## Design Choices

### 1. SAMS-Specific Over Generic

The existing `verification-loop` skill uses `npm run build` and
`npx tsc --noEmit`, which don't apply to this Deno project. The new playbook
uses `deno fmt`, `deno task check`, `deno test -A`, and `deno task e2e` — the
actual SAMS commands.

### 2. Safety Matrix Over Blanket Rules

The nightly ops runbook includes a task safety matrix that categorizes tasks by
risk level. This is more useful than "don't automate anything" — it lets the
operator make informed decisions.

### 3. Copy-Paste Prompts Over Documentation

The worker prompts are designed to be pasted directly into Claude sessions. Each
includes explicit scope boundaries, allowed files, forbidden actions, and
expected report format. This eliminates ambiguity about what the worker should
and shouldn't do.

### 4. Failure Decision Trees

The verification playbook includes a decision tree for interpreting failures.
Instead of "if it fails, fix it," the tree maps failure patterns to specific
causes and fixes. This is more actionable for AI workers.

### 5. Pre-existing Issue Handling

All three documents explicitly address the 43 modified source files in the
working tree. This prevents AI workers from attempting to fix user work.

---

## Recommended Next Tasks

### Priority 1: Test Coverage (High Impact)

Use prompt #5 (Test Hardening) to add unit tests for untested domain modules:

- `tests/unit/domain/customer.test.ts`
- `tests/unit/domain/order.test.ts`
- `tests/unit/domain/sample.test.ts`
- `tests/unit/auth-rbac.test.ts`
- `tests/unit/auth-password.test.ts`

### Priority 2: Security Fixes (High Risk)

The routes audit identified critical security issues:

1. Admin user POST handlers lack permission checks (privilege escalation)
2. Health endpoint behind auth (monitoring can't reach it)
3. Portal middleware missing SameSite=Strict on session-clear cookie

### Priority 3: E2E Coverage (Medium Impact)

Use prompt #6 (E2E Stabilization) to add dashboard workflow tests:

- Sample CRUD E2E
- Order management E2E
- Customer CRUD E2E
- Barcode receiving E2E

### Priority 4: Code Quality (Low Risk)

Extract shared utilities identified in audits:

- `lib/format.ts` (formatDate, formatFileSize)
- `lib/zip.ts` (shared ZIP builder)
- `generateCode()` helper (deduplicate 3 instances)
