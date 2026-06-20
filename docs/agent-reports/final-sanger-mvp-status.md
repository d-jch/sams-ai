# Final Sanger MVP Status

Date: 2026-06-20

## 1. Backlog Status

| Slice | Area                                              | Status                                        | Evidence                                                                                                                                                                                                                               |
| ----- | ------------------------------------------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Report CSV export checkpoint                      | Complete                                      | `tests/unit/report-export.test.ts` covers headers, escaping, empty rows, and CR/CRLF quoting.                                                                                                                                          |
| 2     | Staff sample receiving hardening                  | Implemented with remaining UX/RBAC follow-ups | Receive path sets `received_date`/`received_by`, repeat receive is idempotent, barcode lookup returns receive timestamp alias, UI shows received timestamp. Tests cover receive helper behavior and DB timestamp/idempotency behavior. |
| 3     | Staff result upload / delivery timestamp behavior | Partially hardened                            | `uploadResultFile()` now validates the order exists before storing a result. `transitionOrderStatus()` preserves existing `completed_date`, but this is in an already-dirty order file and still lacks focused tests.                  |
| 4     | Customer result download ownership                | Verified existing behavior                    | Portal single-result and bulk ZIP routes already enforce customer ownership and exclude soft-deleted results; staff download remains permission-based. Existing customer isolation integration tests cover cross-customer denial.      |
| 5     | Staff operational report integration tests        | Complete                                      | `tests/integration/sanger-operational-report.test.ts` covers report rows, result counts, soft-deleted result exclusion, customer identifier, and completed date.                                                                       |
| 6     | Final Sanger MVP audit                            | Complete                                      | `docs/agent-reports/final-sanger-mvp-audit.md` documents capabilities, gaps, and recommended missing tests.                                                                                                                            |
| 7     | Missing tests from audit                          | Partially complete                            | Added DB integration coverage for sample receiving happy path and repeat receive idempotency in `tests/integration/sample-receiving-api.test.ts`. Result upload/download integration tests remain.                                     |
| 8     | Final status artifact                             | Complete                                      | This file.                                                                                                                                                                                                                             |

## 2. Relevant Changed Files

Product/test changes from this run:

- `islands/BarcodeScanner.tsx`
- `lib/domain/result.ts`
- `lib/domain/sample.ts`
- `routes/api/v1/samples/[id].ts`
- `routes/api/v1/samples/barcode/[code].ts`
- `tests/unit/report-export.test.ts`
- `tests/unit/sample-receive.test.ts`
- `tests/integration/sample-receiving-api.test.ts`
- `tests/integration/sanger-operational-report.test.ts`
- `docs/agent-reports/final-sanger-mvp-audit.md`
- `docs/agent-reports/final-sanger-mvp-status.md`

Pre-existing unrelated dirty files were preserved, including service catalog,
lab queue, instrument adapter, automation, equipment dashboard, sidebar, and
portal service work.

## 3. Latest Verification

Commands run successfully during this backlog pass:

```bash
deno fmt
deno task check
deno test -A tests/unit/report-export.test.ts
deno test -A tests/unit/sample-receive.test.ts
deno test -A tests/integration/sample-receiving-api.test.ts
deno test -A tests/integration/sanger-operational-report.test.ts
deno test -A tests/integration/customer-isolation.test.ts
```

Latest observed results:

- `deno task check`: pass.
- `tests/unit/report-export.test.ts`: 3 passed.
- `tests/unit/sample-receive.test.ts`: 3 passed.
- `tests/integration/sample-receiving-api.test.ts`: 2 passed.
- `tests/integration/sanger-operational-report.test.ts`: 5 passed.
- `tests/integration/customer-isolation.test.ts`: worker reported 5 passed for
  Slice 4.

The worker also ran `deno task test` once and reported broad integration
failures. That broad suite result was not used as a slice acceptance gate
because the backlog requested relevant tests per slice and the focused Sanger
MVP tests above passed.

## 4. Remaining Gaps / Risks

- `sample:receive` is not explicitly provisioned in seed roles; the receive API
  currently accepts either `sample:receive` or the existing `sample:update`.
- Sample receiving still lacks HTTP route-level integration tests that execute
  the Fresh handler directly.
- Result upload/download still lacks a dedicated integration test covering staff
  upload, staff download, portal own-result download, and portal denial.
- `BarcodeScanner` still uses a single message state for both success and error
  UX.
- Portal bulk ZIP download is in-memory and lacks size limits/streaming.
- Operational report has no date range filter or pagination.
- Existing unrelated dirty files make final integration riskier; review them
  separately before commit.

## 5. Recommended Next Steps

1. Add focused result upload/download integration coverage.
2. Add explicit `sample:receive` role permissions in a migration/seed update.
3. Add route-level sample receiving tests around `PATCH /api/v1/samples/:id`.
4. Add E2E smoke tests for barcode receiving, result upload/download, and CSV
   report export.
5. Review unrelated dirty feature work before preparing a commit or PR.
