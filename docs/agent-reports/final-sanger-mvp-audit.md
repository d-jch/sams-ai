# Final Sanger MVP Audit

Date: 2026-06-20

## 1. Exact Files Inspected

### Domain / business logic

- `lib/domain/sample.ts` — sample CRUD, barcode lookup, status transitions,
  receiving normalizer
- `lib/domain/result.ts` — result file upload, download info, soft-delete,
  reaction management
- `lib/domain/order.ts` — portal Sanger order creation, draft update, reaction
  validation
- `lib/domain/report.ts` — Sanger operational report query + CSV export
- `lib/auth/access.ts` — dashboard permission map, `canAccessDashboardPath`
- `lib/auth/rbac.ts` — permission check helpers

### API routes

- `routes/api/v1/samples/[id].ts` — PATCH with receive-aware transition
- `routes/api/v1/samples/barcode/[code].ts` — barcode GET lookup
- `routes/api/v1/results/[resultId].ts` — DELETE (soft-delete result file)
- `routes/api/v1/results/[resultId]/download.ts` — staff result download
- `routes/api/v1/portal/results/[resultId]/download.ts` — portal single-result
  download with ownership check
- `routes/api/v1/portal/orders/[orderId]/results/download-all.ts` — portal bulk
  ZIP download with ownership check

### UI routes / pages

- `routes/(dashboard)/samples/receive.tsx` — staff barcode receiving page
- `routes/(dashboard)/reports/index.tsx` — Sanger operational report export page
- `routes/portal/my-orders/[id].tsx` — portal order detail with result display +
  download links
- `routes/portal/my-orders/new.tsx` — portal Sanger order submission with
  reaction table

### Islands (client-side)

- `islands/BarcodeScanner.tsx` — barcode scan + receive UI
- `islands/ResultUpload.tsx` — staff result upload per reaction
- `islands/SangerReactionTable.tsx` — reaction row editor with Excel import

### Tests

- `tests/unit/report-export.test.ts` — CSV export column + escaping (3 tests)
- `tests/integration/sanger-operational-report.test.ts` — DB-level report query
  (5 tests)
- `tests/unit/sample-receive.test.ts` — receiving normalizer unit tests (3
  tests)

### Prior agent reports

- `docs/agent-reports/slice-2-sample-receiving-analysis.md`
- `docs/agent-reports/slice-2-sample-receiving-blocker.md`
- `docs/agent-reports/slice-3-result-upload-blocker.md`
- `docs/agent-reports/slice-4-result-download-blocker.md`

## 2. Current MVP Capability Summary

### Report export (Slice 1 area)

- **Implemented**: `lib/domain/report.ts` has a working
  `listSangerOperationalReportRows()` query that JOINs orders → customers →
  order_items (sanger) → order_item_reactions → samples → result_files. Returns
  12 columns: order code/ID, customer identifier, order status, sample
  code/barcode, received date, reaction sample name, primer, result file count,
  latest upload timestamp, completed date.
- **CSV export**: `sangerOperationalReportToCsv()` handles RFC 4180 quoting for
  commas, double-quotes, CR, LF.
- **Dashboard page**: `/reports?format=csv` serves the CSV behind `report:read`
  permission.
- **Unit tests**: 3 CSV tests covering escaping, empty rows, CR/LF quoting.
- **Integration tests**: 5 DB tests covering columns, result counting,
  soft-delete exclusion, customer name resolution, completed date.

### Sample receiving (Slice 2)

- **Implemented**: `PATCH /api/v1/samples/:id` with `status: "received"` calls
  `transitionSampleStatus()` which sets `received_date` and `received_by`. Uses
  `normalizeSampleForReceiving()` for idempotency (`allowSameStatus: true`).
  Returns `meta.alreadyReceived`.
- **Barcode lookup**: `GET /api/v1/samples/barcode/:code` returns sample with
  `receivedAt` alias. Checks `sample:read`.
- **Permission**: receive path checks `sample:receive` OR `sample:update`
  (fallback). No dedicated `sample:receive` permission exists in roles yet.
- **UI**: `BarcodeScanner` island performs lookup → receive flow. Shows received
  list with timestamps. Uses server response data. Focus returns to input after
  success.
- **Unit tests**: 3 tests for `isSampleReceivable`,
  `normalizeSampleForReceiving`, and non-receivable status rejection.

### Result upload (Slice 3 area)

- **Implemented**: `ResultUpload` island allows per-reaction file upload (ab1,
  seq kinds) via `POST /api/v1/orders/:orderId/results/upload`. Supports file
  kind validation, storage (local/S3), checksum, audit logging.
- **Delete**: `DELETE /api/v1/results/:resultId` soft-deletes with audit.
  `result:delete` permission.
- **Reaction management**: `ensureReactionsExist()` idempotently creates
  `order_item_reactions` rows from `sequencing_config`.

### Customer result downloads (Slice 4)

- **Single file**: `GET /api/v1/portal/results/:resultId/download` with customer
  ownership verification via JOIN on `customers.user_id`. Supports S3 presigned
  redirect or local stream.
- **Bulk ZIP**: `GET /api/v1/portal/orders/:orderId/results/download-all`
  creates in-memory ZIP organized by `sample_name/primer_name/filename`. Same
  ownership check.
- **Portal order detail**: `/portal/my-orders/:id` displays reactions grouped by
  sample with download links. Results shown for completed/invoiced/paid orders.

### Operational report tests (Slice 5 area)

- Covered by the unit + integration tests in Slice 1 area above. Tests validate
  the query returns correct columns, counts, excludes soft-deleted files, uses
  customer name, and reflects completed status.

## 3. Backlog Slice Acceptance Status

| Slice | Description                              | Status                    | Notes                                                                                                                                                                                                                                                                              |
| ----- | ---------------------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Report export + operational report tests | **Implemented**           | CSV export working with 8 tests (3 unit + 5 integration). Dashboard page serves CSV.                                                                                                                                                                                               |
| 2     | Staff sample receiving hardening         | **Partially implemented** | Core receive flow works with idempotency and custody logging. Gaps: no `sample:receive` permission in roles, no e2e tests, no explicit "already received" UI banner (uses error signal for both success/error). Blocker file notes worker failure, but code was later implemented. |
| 3     | Result upload                            | **Implemented**           | Upload, delete, reaction management all functional. Island supports ab1/seq kinds. Missing: dedicated upload integration/e2e tests.                                                                                                                                                |
| 4     | Customer result downloads                | **Implemented**           | Single + bulk download with ownership checks. Portal UI shows results with download links. Missing: dedicated integration/e2e tests for download paths.                                                                                                                            |
| 5     | Operational report tests                 | **Implemented**           | 8 tests covering CSV export + DB query.                                                                                                                                                                                                                                            |

## 4. Remaining Risks / Gaps

1. **No `sample:receive` permission in seed roles**: The PATCH route accepts
   `sample:receive` OR `sample:update`, but no role explicitly grants
   `sample:receive`. Works today via `sample:update` fallback but is
   semantically imprecise.

2. **BarcodeScanner error signal shared for success/error**: The `error` signal
   displays both success confirmations and errors. A dedicated success state or
   `meta.alreadyReceived` banner is not rendered distinctly.

3. **No integration tests for sample receiving API flow**:
   `sample-receive.test.ts` tests domain logic only. No HTTP-level test for
   `PATCH /api/v1/samples/:id` receive happy path or idempotency.

4. **No integration tests for result upload/download**: Result file upload via
   the API route and portal download routes lack dedicated integration tests.

5. **No e2e tests for any Sanger MVP flow**: No Playwright specs for barcode
   receiving, result upload, result download, or report export.

6. **Portal download routes use non-standard path**:
   `routes/api/v1/portal/results/[resultId]/download.ts` and
   `routes/api/v1/portal/orders/[orderId]/results/download-all.ts` exist but are
   not under the standard `api/v1` middleware (they use portal auth via session
   cookie + customer ownership JOIN). Functional but worth confirming middleware
   coverage.

7. **ZIP download-all has no pagination/streaming cap**: Large orders with many
   result files could produce very large in-memory ZIPs. No size limit or
   streaming ZIP is implemented.

8. **Operational report has no date-range filter**:
   `listSangerOperationalReportRows()` returns all non-deleted orders. No
   pagination or date filtering.

9. **`completed_date` column**: The report uses `orders.completed_date` which
   exists in schema, but there is no `delivered_at` field. Report documentation
   in the UI page correctly notes this.

## 5. Missing Tests Recommended for Slice 7

| Priority | Test                                                              | File                                                         |
| -------- | ----------------------------------------------------------------- | ------------------------------------------------------------ |
| P0       | Integration: sample receiving PATCH happy path + idempotency      | `tests/integration/sample-receiving-api.test.ts`             |
| P0       | Integration: result file upload + download (staff + portal)       | `tests/integration/result-upload-download.test.ts`           |
| P1       | Integration: portal bulk ZIP download with ownership check        | `tests/integration/portal-download.test.ts`                  |
| P1       | Integration: operational report with date range (if filter added) | Extend `tests/integration/sanger-operational-report.test.ts` |
| P2       | E2E: barcode scan → receive → verify received_date shown          | `tests/e2e/dashboard/barcode-receiving.spec.ts`              |
| P2       | E2E: staff upload result → customer downloads result              | `tests/e2e/portal/result-download.spec.ts`                   |
| P2       | E2E: dashboard export CSV → verify columns                        | `tests/e2e/dashboard/report-export.spec.ts`                  |
| P3       | Unit: `createZipBinary` correctness (CRC, structure)              | Inline or `tests/unit/zip.test.ts`                           |

## 6. Recommended Verification Commands

```bash
# Format + lint + type check
deno fmt
deno task check

# Run report unit tests
deno test -A tests/unit/report-export.test.ts

# Run report integration tests (requires DB)
deno test -A tests/integration/sanger-operational-report.test.ts

# Run sample receiving unit tests
deno test -A tests/unit/sample-receive.test.ts

# Run all unit/integration tests
deno task test

# Run e2e tests (once written)
deno task e2e
```

## 7. Unrelated Dirty Files to Preserve

The following files have uncommitted changes that are **not part of the Sanger
MVP audit** and should not be reverted or committed as part of this slice:

**Modified (tracked):**

- `components/PortalSidebar.tsx`
- `components/Sidebar.tsx`
- `islands/BarcodeScanner.tsx`
- `lib/auth/access.ts`
- `lib/domain/order.ts`
- `lib/domain/result.ts`
- `lib/domain/sample.ts`
- `lib/domain/types.ts`
- `routes/(dashboard)/equipment/index.tsx`
- `routes/api/v1/samples/[id].ts`
- `routes/api/v1/samples/barcode/[code].ts`
- `tests/unit/report-export.test.ts`

**Untracked (new files):**

- `docs/agent-reports/automation-worker-hardening-review.md`
- `docs/agent-reports/automation-worker-mvp-review.md`
- `docs/agent-reports/customer-isolation-p0-tests.md`
- `docs/agent-reports/instrument-adapter-mvp-quick-review.md`
- `docs/agent-reports/instrument-integration-architecture.md`
- `docs/agent-reports/lab-operations-dashboard-design.md`
- `docs/agent-reports/lab-queue-mvp-quick-review.md`
- `docs/agent-reports/mimo-worker-write-smoke-test.md`
- `docs/agent-reports/service-catalog-design.md`
- `docs/agent-reports/service-catalog-mvp-quick-review.md`
- `docs/agent-reports/slice-2-sample-receiving-analysis.md`
- `docs/agent-reports/slice-2-sample-receiving-blocker.md`
- `docs/agent-reports/slice-3-result-upload-blocker.md`
- `docs/agent-reports/slice-4-result-download-blocker.md`
- `docs/audits/customer-isolation-security-audit.md`
- `docs/prompts/commercial-service-catalog-design.md`
- `docs/prompts/customer-isolation-p0-tests.md`
- `docs/prompts/lab-operations-dashboard-design.md`
- `docs/prompts/unmanned-lab-automation-roadmap.md`
- `docs/roadmaps/` (directory)
- `docs/specs/` (directory)
- `lib/db/migrations/014_service_catalog.sql`
- `lib/db/migrations/015_service_catalog_details.sql`
- `lib/db/migrations/016_lab_work_queues.sql`
- `lib/db/migrations/017_instrument_adapters.sql`
- `lib/db/migrations/018_automation_worker_permissions.sql`
- `lib/domain/automation.ts`
- `lib/domain/lab.ts`
- `lib/domain/service.ts`
- `routes/(dashboard)/lab/` (directory)
- `routes/api/v1/automation/` (directory)
- `routes/api/v1/instrument-adapters/` (directory)
- `routes/api/v1/lab/` (directory)
- `routes/api/v1/services/` (directory)
- `routes/portal/my-orders/new/` (directory)
- `routes/portal/services/` (directory)
- `tests/integration/customer-isolation.test.ts`
- `tests/integration/instrument-adapters.test.ts`
- `tests/integration/sanger-operational-report.test.ts`
- `tests/integration/service-catalog.test.ts`
- `tests/unit/sample-receive.test.ts`

These represent parallel workstreams (service catalog, lab queues, instrument
adapters, automation worker, customer isolation, operational report integration
tests) and should not be touched by this audit slice.
