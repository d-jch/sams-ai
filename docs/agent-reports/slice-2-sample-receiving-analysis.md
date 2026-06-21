# Slice 2 Analysis: Staff Sample Receiving Hardening

## 1) Current implementation summary

The barcode receiving workflow today is minimally functional:

- `/samples/receive` renders a page wrapper around the `BarcodeScanner` island
  (`routes/(dashboard)/samples/receive.tsx`).
- `BarcodeScanner` performs a barcode lookup via
  `GET /api/v1/samples/barcode/:code`, then sends `PATCH /api/v1/samples/:id`
  with `{ status: "received", notes: "条码扫描接收" }`.
- The PATCH route (`routes/api/v1/samples/[id].ts`) currently applies
  `updateSample()` for any non-empty PATCH body and ignores `status` / `notes`
  fields.
- Lookup is handled by `findByBarcode()` using exact match (`s.barcode = $1`).
- `transitionSampleStatus()` in `lib/domain/sample.ts` does support setting
  `received_date = now()` and `received_by`, but the receiving PATCH path never
  calls it.
- Staff routing exists via `lib/auth/access.ts` (`canAccessDashboardPath`
  requires `sample:read`), but the receive route handler does not enforce
  `sample:receive`.
- UI currently shows lookup results and a simple success/error message; it does
  not differentiate already-received samples, set focus after success cleanly,
  or show received_date.

## 2) Exact files inspected

- `routes/(dashboard)/samples/receive.tsx`
- `islands/BarcodeScanner.tsx`
- `routes/api/v1/samples/[id].ts`
- `routes/api/v1/samples/barcode/[code].ts`
- `routes/api/v1/samples/index.ts`
- `lib/domain/sample.ts`
- `lib/auth/access.ts`
- `lib/auth/rbac.ts`
- `lib/auth/session.ts`
- `tests/integration/portal-order-flow.test.ts`
- `docs/api/api-contract-notes.md`
- `docs/test-coverage-plan.md`
- `docs/agent-reports/slice-2-sample-receiving-blocker.md`

## 3) Existing behavior for barcode lookup

Current lookup (`findByBarcode`) does an exact match on `samples.barcode`:

- `routes/api/v1/samples/barcode/[code].ts` calls
  `findByBarcode(ctx.params.code)`.
- `lib/domain/sample.ts` runs: `s.barcode = $1`.
- API returns 404 with
  `{ error: { code: "NOT_FOUND", message: "No sample with that barcode" } }`
  when not found.
- The UI allows Enter key or button click to trigger lookup; it displays
  `json.error?.message ?? "未找到样本"`.

No fuzzy/alias lookup exists today. No dedupe or limit to valid pre-registered
statuses.

## 4) Existing behavior for `received_date` / `received_at`

- Schema/docs use `received_date`.
- `transitionSampleStatus()` sets `received_date = now()` and
  `received_by = <userId>` only when `newStatus === "received"`.
- The sample API PATCH handler (`routes/api/v1/samples/[id].ts`) currently
  ignores `status` and calls `updateSample()` instead, so `received_date` is
  never actually written by today’s receiving workflow.
- UI/docs sometimes alias or display `received_date AS received_at`, so UI
  expects a `received_at` key in sample JSON responses, but this is
  inconsistent.

## 5) Idempotency behavior for repeat receive

There is no idempotency today:

- If a sample is already `received`, `transitionSampleStatus()` would call
  `validateTransition()` and likely reject a duplicate `registered → received`
  transition.
- However, the PATCH API never calls `transitionSampleStatus`, so current
  behavior is effectively dead code for receiving.
- No idempotency key or “already received” soft-success handling exists in the
  API or UI.

## 6) Staff permission behavior

- Dashboard route matching uses `canAccessDashboardPath()` to require
  `sample:read` for `/samples` and subpaths.
- `BarcodeScanner` is a client island; it calls API endpoints with no extra
  header beyond session cookie.
- The barcode GET API checks `sample:read`.
- The PATCH API currently checks `sample:update`.
- There is no `sample:receive` permission gate today; the dedicated receive
  action still falls through generic update.
- Audit logging for `STATUS_CHANGE` exists inside `transitionSampleStatus`, but
  is unused for receive due to current API path.

## 7) UI display behavior

Current UI behavior:

- Shows scanned barcode field and buttons for lookup and receive.
- Shows `currentSample` details after lookup.
- After PATCH success, pushes `currentSample` into `received` list with
  `status: "received"` without using server response data.
- Shows toast-like `error` signal for success and error; same signal is used for
  both failure and success messaging.
- Does not clearly show `received_date`, customer name, order code, or storage
  status.
- Does not disable duplicate action when sample is already received.

## 8) Gaps against Slice 2 acceptance criteria

Assumed Slice 2 acceptance criteria for “staff sample receiving hardening”:

- **Permission enforcement**: dedicated receiving permission/control
  (`sample:receive` or equivalent) for dashboard receiving.
- **Domain/API correctness**: receive must transition sample status and persist
  `received_date`/`received_by`.
- **Idempotency**: repeated receive for same barcode should succeed or return
  clear “already received” state without error spam.
- **Lookup correctness**: only pre-registered samples should be receivable;
  already received samples should display cleanly.
- **Audit/custody logging**: receive must record custody event and audit log.
- **UI feedback**: clear “already received” message, success confirmation with
  received timestamp, focus management, and disable double-click.
- **Missing tests**: no unit/integration/e2e tests for barcode lookup/receive
  happy path, idempotency, or permission denial.

## 9) Minimal implementation plan for GPT to execute later

1. **API: make sample PATCH receive-aware**
   - In `routes/api/v1/samples/[id].ts`, detect `body.action === "receive"` or
     `body.status === "received"`.
   - Call `transitionSampleStatus(id, "received", userId, body.notes)`.
   - Return updated sample JSON with `received_date` aliased as `received_at`.
   - Add explicit permission check: require `sample:receive` (or `sample:update`
     if Slice 2 chooses to reuse).
   - If sample already `received`, return 200 with current sample and
     `meta.alreadyReceived: true`.

2. **Domain: make receive idempotent**
   - In `transitionSampleStatus`, allow `registered → received` and
     `received → received` (no-op) with optional “already received” indicator.
   - Ensure custody event and audit log are written on first receive only.

3. **Lookup: constrain and enrich**
   - Optionally add status filter or include status/`received_date` in barcode
     GET response.
   - Consider resolving related order/customer code for UI display.

4. **UI hardening in `BarcodeScanner`**
   - On receive success, use server response data directly.
   - Show `received_at` in success message and in received list.
   - Disable receive button while request is in flight.
   - If API says already received, show “已接收” banner instead of error.
   - Keep focus in barcode input after success.

5. **Access control alignment**
   - Add receiving permission to staff role(s) and ensure dashboard sidebar is
     consistent.
   - Confirm `sample:read` remains for GET barcode; add explicit receive
     permission for PATCH.

6. **Tests**
   - Unit: `transitionSampleStatus` happy path, invalid transition,
     already-received idempotency.
   - Integration: `GET /api/v1/samples/barcode/:code` +
     `PATCH /api/v1/samples/:id` receive flow.
   - E2E: `/samples/receive` barcode scan flow and already-received case.
   - Permission: deny receive without `sample:receive`.

## 10) Recommended tests and commands

Recommended tests:

- `deno test -A tests/unit/sample-receive.test.ts`
- `deno test -A tests/integration/sample-receiving.test.ts`
- `npx playwright test tests/e2e/dashboard/barcode-receiving.spec.ts`

Recommended commands:

- `deno fmt`
- `deno task check`
- `deno task test`
- `deno task e2e`
