# Cleanup Audit — 2026-06-19

## Audit Scope

Full repository read-only inventory covering:

- `routes/` (48 files)
- `islands/` (9 files)
- `components/` (5 files)
- `lib/` (41 files + 13 migrations)
- `tests/` (11 files)
- `docs/` (9 files)
- `static/` (13 files)
- Root config files (14 files)

## Current State

- `deno fmt --check` — **PASS** (213 files)
- `deno lint` — **PASS** (110 files)
- `deno task check` — **PASS**
- All existing uncommitted changes are user work (theme toggle, UI
  modernization)

## Findings

### 1. Dead Code — Confirmed Unused

| File                          | Status     | Evidence                                                                                                                                                  |
| ----------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `components/BarcodeLabel.tsx` | **Unused** | Not imported by any route, island, or component. `BarcodePrint.tsx` island serves the same purpose and IS used in dashboard routes.                       |
| `lib/validation.ts`           | **Unused** | Not imported by any file. Contains `required()`, `maxLength()`, `isEmail()`, `oneOf()` — none called anywhere. Validation is done inline in domain files. |

### 2. Outdated Documentation (Not Deleted — Human Decision)

| File                                   | Date       | Notes                                                                                                                                                             |
| -------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AUDIT_REPORT.md`                      | 2026-05-27 | References issues from original audit. Some may be fixed (formatting), some still open (SQL injection, RBAC). Superseded by ongoing work but historically useful. |
| `REMEDIATION_PLAN.md`                  | 2026-05-27 | Action plan from original audit. References `005_sequences.sql` and `005_constraints.sql` that don't exist. Steps partially completed.                            |
| `PLAN.md`                              | 2026-06-16 | Portal download results plan. Implementation appears complete (migrations 012, 013 exist; domain/result.ts exists; upload/download routes exist). May be stale.   |
| `docs/sangon-newPrimerCx.md`           | 2026-06-01 | Research notes on external Sangon site. Reference doc, not code.                                                                                                  |
| `docs/optimization-recommendations.md` | 2026-06-01 | UX improvement suggestions for Sanger ordering. Reference doc, not code.                                                                                          |

### 3. Large Files (>200 lines)

| File                                | Lines | Assessment                                                                                     |
| ----------------------------------- | ----- | ---------------------------------------------------------------------------------------------- |
| `lib/domain/order.ts`               | 872   | Largest file. Contains order CRUD, Sanger reactions, portal order logic. Complex but coherent. |
| `routes/portal/my-orders/[id].tsx`  | 604   | Portal order detail with results display. Complex but single-purpose.                          |
| `lib/domain/sample.ts`              | 584   | Sample lifecycle management. Complex but coherent.                                             |
| `islands/SangerReactionTable.tsx`   | 543   | Sanger reaction input table. Complex UI island.                                                |
| `lib/domain/user.ts`                | 373   | User management. Acceptable size.                                                              |
| `routes/portal/my-orders/index.tsx` | 372   | Portal orders list. Acceptable.                                                                |

### 4. Duplicate Code Patterns

No significant duplicates found. `BarcodeLabel.tsx` and `BarcodePrint.tsx` have
similar barcode rendering but serve different purposes (label vs print button).
`BarcodeLabel` is unused.

### 5. Files Confirmed as Active

| File                        | Status                                                |
| --------------------------- | ----------------------------------------------------- |
| `.claude/skills/daisyui/`   | Active skill directory                                |
| `skills-lock.json`          | Skill lock file, referenced by `.claude/`             |
| `static/theme-init.js`      | Referenced by `routes/_app.tsx`                       |
| `islands/ThemeToggle.tsx`   | Referenced by Sidebar, PortalSidebar, login, register |
| `components/Pagination.tsx` | Used in dashboard list pages                          |
| `lib/http/security.ts`      | Used in `main.ts` and tests                           |
| `lib/barcode.ts`            | Used by `BarcodePrint.tsx` and `BarcodeLabel.tsx`     |
| `lib/pagination.ts`         | Used by all domain list functions                     |
| `lib/audit.ts`              | Used in auth routes and domain files                  |
| `lib/db/create-user.ts`     | CLI script, referenced in `deno.json` tasks           |

### 6. Protected Items (Not Touched)

- All migrations (`lib/db/migrations/`)
- `docs/superpowers/specs/` and `docs/superpowers/plans/`
- `.claude/`, `AGENTS.md`, `CLAUDE.md`, `deno.lock`, `vite.config.ts`,
  `playwright.config.ts`
- All existing uncommitted user changes
- All config files

## Safe Cleanup Actions

1. Delete `components/BarcodeLabel.tsx` — confirmed unused dead code
2. Delete `lib/validation.ts` — confirmed unused dead code

## Deferred to Human Decision

- Whether to update/archive `AUDIT_REPORT.md` and `REMEDIATION_PLAN.md`
- Whether `PLAN.md` is still active or should be archived
- Whether `docs/sangon-newPrimerCx.md` and
  `docs/optimization-recommendations.md` should be moved or archived
- Large file refactoring (order.ts, sample.ts, SangerReactionTable.tsx) — not
  safe cleanup
