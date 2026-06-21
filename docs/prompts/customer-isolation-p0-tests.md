# Claude Task: Customer Isolation Audit And P0 Tests

You are working in `/home/djch/projects/sams-ai`.

Context:

- This is SAMS, a Fresh 2.x + Deno + PostgreSQL LIMS for a commercial sequencing
  lab.
- The current branch is clean at task start.
- Do not commit.
- Admin test password is `12345678`.

Primary objective:

1. Audit customer data isolation for the portal and result-delivery flows.
2. Implement the highest-value P0 tests that prove customers cannot access other
   customers' orders or result files.

Read first:

- `CLAUDE.md`
- `AGENTS.md`
- `.agents/skills/sams-ai/SKILL.md`
- `.agents/skills/sams-ai/references/auth-flow.md`
- `.agents/skills/sams-ai/references/testing-patterns.md`
- `.agents/skills/sams-ai/references/route-map.md`
- `docs/test-coverage-plan.md`
- `docs/e2e-matrix.md`
- `docs/audits/security-audit.md`
- `docs/audits/remediation-plan.md`

Audit scope:

- `routes/portal/**`
- `routes/api/v1/portal/**`
- `routes/api/v1/results/**`
- `routes/api/v1/orders/[orderId]/results/**`
- `lib/domain/order.ts`
- `lib/domain/result.ts`
- `lib/auth/**`
- result download/upload paths
- portal order detail/list/new/delete/revoke flows

Audit output:

- Write `docs/audits/customer-isolation-security-audit.md`.
- Include:
  1. All customer-accessible routes and APIs.
  2. Ownership check pattern used by each route.
  3. Any IDOR or direct-ID access risk.
  4. Result file access risk.
  5. Test gaps.
  6. P0/P1/P2 remediation plan.

Implementation scope:

Implement P0 tests only. Prioritize tests that can run reliably in the existing
project.

P0 test cases:

1. Customer A cannot view Customer B's portal order detail by direct URL.
2. Customer A cannot delete Customer B's draft order through portal API.
3. Customer A cannot download Customer B's result file through portal result
   API.
4. Customer A cannot download Customer B's all-results ZIP through portal API.
5. Staff/admin result download still requires `result:read` and does not
   accidentally become portal-owned.

Preferred test style:

- Use Deno integration tests when possible for precise DB setup and direct
  route/domain calls.
- Use Playwright E2E only if browser behavior is required.
- Keep each test focused and deterministic.
- Use `crypto.randomUUID()` for unique test data.
- Clean up test data in `finally`.
- Use parameterized tagged-template queries only.
- Preserve existing project testing patterns.

Allowed files:

- `docs/audits/customer-isolation-security-audit.md`
- `docs/agent-reports/customer-isolation-p0-tests.md`
- `tests/unit/**/*.test.ts`
- `tests/integration/**/*.test.ts`
- `tests/e2e/**/*.spec.ts`
- `tests/pages/**/*.ts`
- Source files only if a P0 test exposes a real bug that must be fixed.

If a real bug is found:

1. Write a failing test first.
2. Document the bug in `docs/agent-reports/customer-isolation-p0-tests.md`.
3. Make the smallest safe source change.
4. Re-run the focused test and checks.

Forbidden:

- Do not commit.
- Do not delete files.
- Do not run destructive git commands.
- Do not modify production data.
- Do not broaden the task into unrelated refactors.
- Do not change UI styling unless required by a test bug.

Verification:

Run, in order:

```bash
deno fmt
deno task check
deno test -A <new or changed test files>
```

If E2E tests are added or changed:

```bash
deno task e2e
```

Completion report:

Write `docs/agent-reports/customer-isolation-p0-tests.md` with:

- Audit summary.
- Tests added/changed.
- Bugs found and fixed, if any.
- Verification commands and results.
- Remaining risks and recommended next task.
