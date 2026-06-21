# Customer Data Isolation Security Audit

**Date:** 2026-06-20 **Scope:** Portal and result-delivery flows — customer data
isolation **Auditor:** Claude Code automated review

---

## 1. Customer-Accessible Routes and APIs

### Portal UI Routes (`routes/portal/`)

| Method | Path                     | Handler File                                  |
| ------ | ------------------------ | --------------------------------------------- |
| GET    | `/portal`                | `index.tsx` (redirect to `/portal/my-orders`) |
| GET    | `/portal/my-orders`      | `my-orders/index.tsx`                         |
| POST   | `/portal/my-orders`      | `my-orders/index.tsx` (submit/revoke/delete)  |
| GET    | `/portal/my-orders/new`  | `my-orders/new.tsx`                           |
| POST   | `/portal/my-orders/new`  | `my-orders/new.tsx` (create/update draft)     |
| GET    | `/portal/my-orders/[id]` | `my-orders/[id].tsx`                          |
| GET    | `/portal/profile`        | `profile.tsx`                                 |

### Portal API Routes (`routes/api/v1/portal/`)

| Method | Path                                                   | Handler File                                      |
| ------ | ------------------------------------------------------ | ------------------------------------------------- |
| POST   | `/api/v1/portal/orders/[orderId]/delete`               | `portal/orders/[orderId]/delete.ts`               |
| GET    | `/api/v1/portal/orders/[orderId]/results/download-all` | `portal/orders/[orderId]/results/download-all.ts` |
| GET    | `/api/v1/portal/results/[resultId]/download`           | `portal/results/[resultId]/download.ts`           |

### Staff API Routes (result-related)

| Method | Path                                      | Permission      |
| ------ | ----------------------------------------- | --------------- |
| POST   | `/api/v1/orders/[orderId]/results/upload` | `result:upload` |
| GET    | `/api/v1/results/[resultId]`              | `result:read`   |
| DELETE | `/api/v1/results/[resultId]`              | `result:delete` |
| GET    | `/api/v1/results/[resultId]/download`     | `result:read`   |

---

## 2. Ownership Check Pattern by Route

### Portal UI Routes

All portal UI routes derive the current customer from the session user:

```typescript
const customer = await queryOne<{ id: string }>`
  SELECT id FROM customers WHERE user_id = ${user.id} AND deleted_at IS NULL
`;
```

Then filter resources by `customer_id`:

- **Order detail** (`[id].tsx:38`):
  `WHERE id = ${orderId} AND customer_id = ${customer.id} AND deleted_at IS NULL`
- **Order list** (`index.tsx:58`):
  `WHERE o.customer_id = ${customer.id} AND o.deleted_at IS NULL`
- **New/edit order** (`new.tsx:99`):
  `WHERE o.id = ${orderId} AND o.customer_id = ${customer.id} AND o.status = 'draft' AND o.deleted_at IS NULL`
- **POST actions** (`index.tsx:111-134`): Gets customer first, passes
  `customer.id` to domain functions

### Portal API Routes

- **Result download** (`download.ts:13-22`): JOIN
  `result_files → orders → customers` checking `c.user_id = ${user.id}`
- **Download-all ZIP** (`download-all.ts:117-124`): JOIN `orders → customers`
  checking `c.user_id = ${user.id}`
- **Order delete** (`delete.ts:10-15`): Gets customer by `user_id`, passes
  `customer.id` to `deletePortalDraftOrder`

### Domain Functions

- `deletePortalDraftOrder(orderId, customerId)`:
  `WHERE id = $1 AND customer_id = $2 AND status = 'draft'`
- `submitPortalOrder(orderId, customerId, userId)`:
  `WHERE id = $1 AND customer_id = $2 AND status = 'draft'`
- `revokePortalOrder(orderId, customerId, userId)`:
  `WHERE id = $1 AND customer_id = $2 AND status = 'submitted'`
- `updatePortalDraftOrder(orderId, input, userId)`: Uses
  `getPortalCustomer(userId)` then
  `WHERE id = $1 AND customer_id = $2 AND status = 'draft'`

### Staff API Routes

- **Result download**: `hasPermission(permissions, "result:read")` — no
  ownership check (correct for staff)
- **Result delete**: `hasPermission(permissions, "result:delete")` — no
  ownership check (correct for staff)
- **Result upload**: `hasPermission(permissions, "result:upload")` — no
  ownership check (correct for staff)

---

## 3. IDOR / Direct-ID Access Risk

### Assessment: LOW RISK ✅

All portal routes consistently use a two-step ownership verification:

1. **Resolve customer from session user**:
   `SELECT id FROM customers WHERE user_id = ${user.id}`
2. **Filter resources by customer_id**:
   `WHERE ... AND customer_id = ${customer.id}`

This pattern prevents IDOR because:

- The customer ID is never taken from user input (URL params, form data, query
  strings)
- It's always derived from the authenticated session
- Resources are filtered by the derived customer ID in the same query that
  fetches them

**Specific checks:**

- Order detail URL `/portal/my-orders/[id]`: The `[id]` param is the order UUID,
  but the query includes `AND customer_id = ${customer.id}` — safe
- Result download URL `/api/v1/portal/results/[resultId]/download`: The
  `[resultId]` param is a UUID, but the ownership JOIN ensures it belongs to the
  current user's customer — safe
- Order delete API `/api/v1/portal/orders/[orderId]/delete`: Gets customer from
  session, passes to domain function that checks `customer_id` — safe

### Result File Access via Staff API

The staff result download endpoint (`/api/v1/results/[resultId]/download`)
requires `result:read` permission and has no ownership check. This is correct —
staff users should be able to access any result file. Portal users (who have
`portal:read`, `sample:own`, `order:own` but NOT `result:read`) cannot access
this endpoint.

---

## 4. Result File Access Risk

### Portal Result Download

- **Single file** (`/api/v1/portal/results/[resultId]/download`): Ownership
  verified via `result_files → orders → customers` JOIN checking
  `c.user_id = ${user.id}`. Returns 404 if not owned. ✅
- **ZIP download** (`/api/v1/portal/orders/[orderId]/results/download-all`):
  Ownership verified via `orders → customers` JOIN checking
  `c.user_id = ${user.id}`. Returns 404 if not owned. ✅

### Staff Result Download

- **Single file** (`/api/v1/results/[resultId]/download`): Requires
  `result:read` permission. No ownership check — correct for staff. ✅
- **Result metadata** (`/api/v1/results/[resultId]`): Requires `result:read`
  permission. ✅
- **Result delete** (`/api/v1/results/[resultId]`): Requires `result:delete`
  permission. ✅

### Upload

- **Upload** (`/api/v1/orders/[orderId]/results/upload`): Requires
  `result:upload`. Domain function `uploadResultFile` verifies the reaction
  belongs to the order. No customer ownership check — correct for staff. ✅

### Risk Assessment

No cross-customer file access risk identified. Portal routes enforce ownership
via JOIN queries. Staff routes enforce RBAC permissions. The two access paths
are correctly separated.

---

## 5. Test Gaps

### Before This Audit

| Gap                                         | Risk                                                  | Status                    |
| ------------------------------------------- | ----------------------------------------------------- | ------------------------- |
| No cross-customer isolation tests           | Cannot prove customers can't access each other's data | **Addressed by P0 tests** |
| No result download ownership tests          | Cannot prove result files are properly scoped         | **Addressed by P0 tests** |
| No domain-level ownership enforcement tests | Cannot prove domain functions reject wrong customer   | **Addressed by P0 tests** |

### Remaining Gaps

| Gap                                                                                               | Risk                                                                   | Priority |
| ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | -------- |
| No E2E tests for cross-customer access via browser                                                | Browser-level IDOR not tested                                          | P1       |
| No tests for session fixation/hijacking                                                           | Auth bypass not tested                                                 | P1       |
| No tests for concurrent order modification                                                        | Race conditions not tested                                             | P2       |
| No tests for soft-deleted resource access                                                         | Deleted resources might be accessible                                  | P2       |
| Portal order POST handler doesn't re-verify ownership after `getPortalCustomer` for submit/revoke | The domain function checks, but the handler trusts the customer lookup | P2       |

---

## 6. Remediation Plan

### P0 — Critical (Test Coverage)

| #    | Finding                                  | Action                                      | Status  |
| ---- | ---------------------------------------- | ------------------------------------------- | ------- |
| P0-1 | No cross-customer order access tests     | Add integration tests for domain functions  | ✅ Done |
| P0-2 | No cross-customer result download tests  | Add integration tests for ownership queries | ✅ Done |
| P0-3 | No staff vs portal access boundary tests | Add unit test for permission separation     | ✅ Done |

### P1 — Important (Hardening)

| #    | Finding                                                                                  | Action                                                                                               |
| ---- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| P1-1 | No E2E cross-customer tests                                                              | Add Playwright tests with two customer sessions                                                      |
| P1-2 | Portal `new.tsx` POST doesn't verify customer ownership of draftOrderId at handler level | The domain function `updatePortalDraftOrder` checks internally, but handler could add explicit check |
| P1-3 | Error messages in `delete.ts` catch block leak raw error                                 | Replace with generic message                                                                         |

### P2 — Nice to Have

| #    | Finding                                                                | Action                                           |
| ---- | ---------------------------------------------------------------------- | ------------------------------------------------ |
| P2-1 | `sample:own` / `order:own` permissions are assigned but never enforced | Remove from seed or document as aspirational     |
| P2-2 | No test for accessing soft-deleted orders via portal                   | Add test that deleted orders return 404/redirect |
| P2-3 | Result download-all includes deleted files check only at query level   | Add test for edge case                           |

---

## Conclusion

The customer isolation implementation is **solid and consistent**. All portal
routes use the same pattern: derive customer from session user, filter resources
by customer ID. The domain functions accept `customerId` as a parameter and
enforce it in SQL WHERE clauses. Staff routes use RBAC permissions and correctly
do not check ownership.

No IDOR vulnerabilities were found. The primary gap was test coverage, which is
addressed by the P0 integration tests added in this audit.
