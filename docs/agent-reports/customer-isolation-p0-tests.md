# Customer Isolation P0 Tests — Completion Report

**Date:** 2026-06-20

---

## Audit Summary

Audited all customer-accessible routes and APIs for data isolation:

- **Portal UI routes** (`routes/portal/`): 6 routes checked — all use
  `WHERE customer_id = ${customer.id}` derived from session user.
- **Portal API routes** (`routes/api/v1/portal/`): 3 routes checked — all use
  ownership JOINs through `orders → customers` checking
  `c.user_id = ${user.id}`.
- **Staff API routes** (result download/upload/delete): 3 routes checked — all
  use RBAC permission checks (`result:read`, `result:upload`, `result:delete`)
  with no ownership filter (correct for staff).
- **Domain functions** (`deletePortalDraftOrder`, `submitPortalOrder`,
  `revokePortalOrder`, `updatePortalDraftOrder`): All accept `customerId`
  parameter and enforce it in SQL WHERE clauses.

**Finding:** No IDOR or cross-customer access vulnerabilities found. The
ownership check pattern is consistent and correct across all portal routes.

**Full audit:** `docs/audits/customer-isolation-security-audit.md`

---

## Tests Added

**File:** `tests/integration/customer-isolation.test.ts` — 5 tests

| Test | Description                                                                                | Result  |
| ---- | ------------------------------------------------------------------------------------------ | ------- |
| P0-1 | Customer A cannot view Customer B's portal order detail by direct URL                      | ✅ PASS |
| P0-2 | Customer A cannot delete Customer B's draft order through domain function                  | ✅ PASS |
| P0-3 | Customer A cannot download Customer B's result file through portal ownership query         | ✅ PASS |
| P0-4 | Customer A cannot download Customer B's all-results ZIP through portal ownership query     | ✅ PASS |
| P0-5 | Staff result download requires `result:read` and does not accidentally become portal-owned | ✅ PASS |

Each test creates two isolated customer/user pairs with orders, verifies
ownership boundaries in both directions (A→B and B→A), and cleans up all test
data in `finally` blocks.

---

## Bugs Found

**No bugs found.** All ownership checks are correctly implemented. The portal
routes consistently derive the customer ID from the session user and filter
resources by `customer_id`. Domain functions enforce the same pattern via their
`customerId` parameter.

---

## Verification Commands and Results

```bash
# Format check
deno fmt
# Checked 258 files (3 files formatted)

# Lint + type check
deno task check
# Checked 258 files (fmt), Checked 115 files (lint), OK

# New P0 tests
deno test -A tests/integration/customer-isolation.test.ts
# ok | 5 passed | 0 failed (9s)

# All integration tests
deno test -A tests/integration/
# ok | 8 passed | 0 failed (14s)

# Unit tests (pre-existing failure in fresh-app-wrapper, unrelated)
deno test -A tests/unit/
# FAILED | 29 passed | 1 failed (1s) — pre-existing, not caused by this change
```

---

## Remaining Risks and Recommended Next Task

### Remaining Risks

1. **No E2E cross-customer tests** — Integration tests verify domain/query-level
   isolation, but no Playwright tests verify the full HTTP request/response
   cycle with session cookies. A routing misconfiguration could bypass the
   domain layer.
2. **Portal `new.tsx` POST handler** — When updating a draft, the handler passes
   `draftOrderId` to `updatePortalDraftOrder` which internally checks ownership
   via `getPortalCustomer`. However, if the customer lookup fails silently, the
   domain function could throw a generic `NotFoundError` rather than a clear
   "not your order" error.
3. **`sample:own` / `order:own` permissions** — Assigned to the `customer` role
   in seed data but never enforced by `hasPermission()`. Portal isolation is
   done via `customer_id` queries instead. These permissions are misleading dead
   code.
4. **Error message leakage** —
   `routes/api/v1/portal/orders/[orderId]/delete.ts:27` returns
   `(err as Error).message` directly to the client.

### Recommended Next Task

1. **Add Playwright E2E test for cross-customer isolation** — Register two
   customers, create orders, attempt cross-customer URL access via browser. This
   would catch routing-level misconfigurations that integration tests cannot.
2. **Add integration tests for soft-deleted resource access** — Verify that
   deleted orders and results are not accessible via portal routes.
3. **Clean up error messages** — Replace raw error messages in API catch blocks
   with generic user-friendly messages.
