# Fresh Docs Modernization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use
> superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use
> checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the Fresh modernization design in
`docs/superpowers/specs/2026-06-19-fresh-docs-modernization-design.md`.

**Architecture:** Keep the existing Fresh 2 app structure and add small,
testable helpers for security configuration. Apply rendering changes in the app
wrapper and core routes, then verify with Deno tests and project checks.

**Tech Stack:** Fresh 2, Deno, Preact, Vite, Deno test runner.

---

## Files

- Modify: `main.ts` for Fresh middleware imports and middleware registration.
- Modify: `routes/_app.tsx` for view transition support.
- Modify: selected core route files for `Head` titles.
- Create: `lib/http/security.ts` for CSRF origin and CSP configuration helpers.
- Create: `tests/unit/fresh-security.test.ts` for security helper tests.
- Create: `tests/unit/fresh-app-wrapper.test.tsx` for app wrapper rendering.
- Modify: `.env.example` for new production CSRF origin configuration.

## Tasks

### Task 1: Security Configuration Helpers

- [x] Add failing tests for development CSRF defaults, production `CSRF_ORIGINS`
      parsing, and CSP directives.
- [x] Run `deno test -A tests/unit/fresh-security.test.ts` and confirm the
      helpers are missing.
- [x] Create `lib/http/security.ts` with `csrfOriginsForEnv()` and
      `freshCspDirectives()`.
- [x] Run the unit test and confirm it passes.

### Task 2: Fresh Middleware Registration

- [x] Add middleware-level test coverage where feasible without importing
      `main.ts`'s database startup path.
- [x] Update `main.ts` to import `csp` and `trailingSlashes`, register
      `trailingSlashes("never")`, register `csp({ csp: freshCspDirectives() })`,
      and use `csrfOriginsForEnv()`.
- [x] Run `deno fmt` and `deno task check`.

### Task 3: App Wrapper Partial and View Transition

- [x] Add or update an app wrapper rendering test that expects `lang="zh-CN"`,
      `f-client-nav`, `f-view-transition`, and the body partial marker.
- [x] Run the wrapper test and confirm it fails on the missing view transition
      attribute.
- [x] Update `routes/_app.tsx` to add `f-view-transition`.
- [x] Run the wrapper test and confirm it passes.

### Task 4: Page-Level Head Metadata

- [x] Add `Head` titles to core pages: home, login, register, samples, orders,
      customers, portal home, portal order list, portal new order, portal
      profile, and representative detail pages.
- [x] Keep default title in `_app.tsx`.
- [x] Run `deno fmt` and `deno task check`.

### Task 5: Environment Documentation and Verification

- [x] Add `CSRF_ORIGINS` to `.env.example`.
- [x] Run `deno fmt`.
- [x] Run `deno task check`.
- [x] Run `deno task test`.
- [x] Review `git diff` to ensure only intentional files were changed and no
      unrelated dirty work was reverted or staged.
