# Plan: Portal Download Results Feature

## Context

Customers submit Sanger sequencing orders through the portal. After the lab
processes samples, there is no way for customers to download results
(chromatogram .ab1 files, base-called .seq files). We need to add: (1) staff
upload UI in the dashboard, (2) customer download UI in the portal, backed by
pluggable storage (local filesystem for dev, S3/MinIO for production).

Results attach at the **reaction level** (not sample level) because one sample
can have multiple reactions with different primers.

## Implementation Steps

### Step 1: Database Migration `012_reaction_results.sql`

Create two new tables:

**`order_item_reactions`** — first-class reaction entity with stable UUID:

- `id` UUID PK DEFAULT gen_random_uuid()
- `order_item_id` UUID NOT NULL FK → order_items **ON DELETE RESTRICT**
- `reaction_index` INTEGER NOT NULL — 0-based position in JSONB array
- `sample_name` VARCHAR(64) NOT NULL
- `primer_name` VARCHAR(128) NOT NULL
- `template_type` VARCHAR(32)
- `sequencing_requirement` VARCHAR(32)
- `created_at` TIMESTAMPTZ DEFAULT now()
- UNIQUE(order_item_id, reaction_index)
- INDEX on order_item_id

**`result_files`** — file metadata, FK to reaction:

- `id` UUID PK DEFAULT gen_random_uuid()
- `reaction_id` UUID NOT NULL FK → order_item_reactions **ON DELETE RESTRICT**
- `order_id` UUID NOT NULL FK → orders
- `file_kind` VARCHAR(16) NOT NULL —
  'ab1','seq','fasta','pdf','txt','zip','qc_report'
- `original_filename` VARCHAR(255) NOT NULL
- `storage_provider` VARCHAR(16) NOT NULL — 'local' or 's3'
- `storage_bucket` VARCHAR(128) — null for local
- `storage_key` VARCHAR(512) NOT NULL — generated from UUIDs, never user input
- `mime_type` VARCHAR(128) NOT NULL
- `file_size_bytes` BIGINT NOT NULL
- `checksum_sha256` VARCHAR(64) NOT NULL
- `uploaded_by` UUID NOT NULL FK → users
- `uploaded_at` TIMESTAMPTZ DEFAULT now()
- `deleted_at` TIMESTAMPTZ — soft delete
- `deleted_by` UUID FK → users
- `notes` TEXT
- `metadata` JSONB DEFAULT '{}'
- INDEX on reaction_id, order_id
- Partial index WHERE deleted_at IS NULL

**Backfill**: Loop existing order_items with non-null sequencing_config. For
each reaction in the JSONB array, insert a row into `order_item_reactions` with
the correct (order_item_id, reaction_index). Do NOT write reactionId back into
JSONB — the relational table is the source of truth; JSONB remains a
display/input snapshot. Portal and dashboard code look up reactions via
(order_item_id, reaction_index) through the relational table.

### Step 2: Storage Provider Abstraction `lib/storage/mod.ts`

Interface + two drivers. Env var `STORAGE_DRIVER` selects: `'local'` (default)
or `'s3'`.

**`lib/storage/types.ts`**:

```typescript
export interface StorageProvider {
  upload(
    key: string,
    data: ReadableStream<Uint8Array>,
    contentType: string,
  ): Promise<void>;
  download(
    key: string,
  ): Promise<
    {
      body: ReadableStream<Uint8Array>;
      contentType: string;
      contentLength: number;
    }
  >;
  delete(key: string): Promise<void>;
}
```

**`lib/storage/local.ts`** — writes to `STORAGE_LOCAL_DIR` (default
`./uploads`).

- `upload`: write file to `{dir}/{key}`
- `download`: read file, return stream
- `delete`: unlink file

No `getUrl` method. The download endpoint always authorizes by resultId, then
calls `download()` to get a stream. No generic raw-key serve route.

**`lib/storage/s3.ts`** — AWS SDK v3, works with MinIO/AIStor.

- `upload`: PutObjectCommand
- `download`: GetObjectCommand, return stream
- `delete`: DeleteObjectCommand
- `getPresignedDownloadUrl(key, expiresIn?)`: GetObjectCommand presigned, 1h
  default. Used by the download endpoint to 302-redirect after auth.

**`lib/storage/mod.ts`** — factory, reads env, returns the active provider.

Add to `deno.json` imports:

```json
"@aws-sdk/client-s3": "npm:@aws-sdk/client-s3@^3",
"@aws-sdk/s3-request-presigner": "npm:@aws-sdk/s3-request-presigner@^3"
```

Env vars (AWS-compatible naming):

- `STORAGE_DRIVER` — `'local'` or `'s3'`
- `STORAGE_LOCAL_DIR` — local path (default `./uploads`)
- `S3_ENDPOINT` — MinIO/AIStor endpoint URL
- `S3_BUCKET` — bucket name
- `S3_ACCESS_KEY_ID` — access key
- `S3_SECRET_ACCESS_KEY` — secret key
- `S3_REGION` — region (default `us-east-1`)
- `S3_FORCE_PATH_STYLE` — `'true'` for MinIO

**storage_key format**:
`results/{orderId}/{reactionId}/{resultFileId}/{safe-kind}` Generated
server-side from UUIDs. The `safe-kind` is the file_kind. Original filename is
stored only in `original_filename` for Content-Disposition.

### Step 3: Edit Protection — Results Block Reaction Changes

**Invariant**: Once a result file exists for a reaction (non-deleted rows in
`result_files`), that reaction cannot be edited or removed.

Implementation in `replacePortalOrderChildren` (lib/domain/order.ts:95):

- Before deleting order_items, query whether any non-deleted result_files exist
  for the order's reactions.
- If results exist, throw a
  `ConflictError("Cannot edit order after results
  have been uploaded. Delete results first or contact support.")`.
- This applies only to orders that already have results. Draft orders without
  results continue to use the existing delete-and-reinsert pattern unchanged.
- Staff can still edit reactions by first deleting the result files (via the
  delete API), then editing the order.

The RESTRICT foreign keys (Step 1) provide a second safety net: even if
application code fails to check, the database will refuse to cascade-delete
reactions that have result_files rows.

### Step 4: Domain Layer `lib/domain/result.ts`

Types:

- `ReactionResult` — id, reactionId, orderId, fileKind, originalFilename,
  storageProvider, storageBucket, storageKey, mimeType, fileSizeBytes,
  checksumSha256, uploadedBy, uploadedAt, deletedAt, deletedBy, notes, metadata
- `ReactionWithResults` — id, orderItemId, reactionIndex, sampleName,
  primerName, templateType, sequencingRequirement, results[]

Functions:

- `getReactionsByOrderItemId(orderItemId)` → ReactionWithResults[]
- `getResultsByOrderId(orderId)` → ReactionWithResults[] (excluding deleted)
- `uploadResultFile({reactionId, orderId, fileKind, data, originalFilename,
  mimeType, fileSizeBytes, checksumSha256, userId, notes?})`
  → ReactionResult
  - Validates reaction exists and belongs to order
  - Calls storage.upload
  - Inserts row into result_files
  - Logs audit event
- `getResultFileById(resultId)` → ReactionResult (excluding deleted)
- `softDeleteResultFile(resultId, userId)` — sets deleted_at/deleted_by, logs
  audit. Does NOT delete from storage (cleanup is a separate job).
- `getResultDownloadInfo(resultId)` → {storageProvider, storageBucket,
  storageKey, originalFilename, mimeType}

### Step 5: API Endpoints

All endpoints authorize first, then serve.

**`routes/api/v1/orders/[orderId]/results/upload.ts`** — POST (staff)

- Permission: `result:upload`
- Accepts multipart/form-data: reactionId, fileKind, file, notes?
- Validates reaction belongs to order, file extension matches fileKind
- Computes sha256 during upload
- Returns created ReactionResult

**`routes/api/v1/results/[resultId]/download.ts`** — GET (staff)

- Permission: `result:read`
- Validates result not soft-deleted
- For local storage: calls `storage.download(key)`, streams response with
  Content-Disposition: attachment; filename="{originalFilename}"
- For s3 storage: calls `storage.getPresignedDownloadUrl(key)`, returns 302

**`routes/api/v1/results/[resultId].ts`** — DELETE (staff)

- Permission: `result:delete`
- Calls softDeleteResultFile (sets deleted_at, logs audit)

**`routes/api/v1/portal/results/[resultId]/download.ts`** — GET (portal)

- Permission: `portal:read`
- Verifies result's order belongs to logged-in customer
- Same download logic as staff endpoint

**`routes/api/v1/portal/orders/[orderId]/results/download-all.ts`** — GET

- Streams a ZIP archive of all non-deleted results for the order
- Structure in ZIP: `{sampleName}/{primerName}/{filename}`
- Streams each file from storage into the ZIP (do not buffer entire ZIP in
  memory)
- Uses a streaming ZIP library (check jsr: first, fall back to npm:)

### Step 6: Staff Dashboard Upload UI

Modify `routes/(dashboard)/orders/[id]/index.tsx`:

- Fetch reactions + results via `getResultsByOrderId` in GET handler
- Add a "测序结果" section after service items
- Render reaction table with file status and upload buttons

New island `islands/ResultUpload.tsx`:

- Props: orderId, reactions with results
- Per-reaction row: sample name, primer name, file kind badges, file size,
  upload date
- "Upload" button opens file picker (.ab1/.seq), POSTs FormData to upload API
- "Delete" button with confirmation dialog (calls DELETE endpoint)
- After upload/delete, re-fetch results list

### Step 7: Portal Download UI

Modify `routes/portal/my-orders/[id].tsx`:

- Fetch results via `getResultsByOrderId` in GET handler
- Add "测序结果" section below Sanger reactions
- Group by sample name → primer name
- Each result: file kind badge, filename, size, download link
- Download link → `/api/v1/portal/results/{resultId}/download`
- "Download All" button → `/api/v1/portal/orders/{orderId}/results/download-all`
- If no results yet, show "暂无结果"

### Step 8: Permission Migration `013_result_permissions.sql`

Update role permissions:

- `lab_manager`: add `result:upload`, `result:read`, `result:delete`
- `technician`: add `result:upload`, `result:read`
- `sales`: add `result:read`
- `admin`: already has `*`, no change
- `customer`: covered by portal ownership check

### Step 9: Maintenance / Cleanup

Add `lib/domain/result-cleanup.ts`:

- Finds result_files with non-null deleted_at older than 30 days
- Deletes the object from storage
- Hard-deletes the DB row
- Can be run via cron or manual trigger

## Key Design Decisions

| Decision            | Choice                                                                  | Reason                                                         |
| ------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------- |
| Reaction identity   | Created in migration, maintained transactionally in order create/update | No lazy mutation; consistent IDs                               |
| FK cascades         | RESTRICT on both result_files→reactions and reactions→order_items       | Prevents accidental data loss from cascading deletes           |
| Edit protection     | Application check + DB RESTRICT                                         | Results block reaction edits; explicit error message           |
| JSONB reactionId    | NOT written back                                                        | Relational table is source of truth; JSONB is display snapshot |
| Table design        | Separate `order_item_reactions` + `result_files`                        | Proper relational integrity                                    |
| Storage abstraction | `StorageProvider` interface, local + s3 drivers                         | Works in dev (local) and prod (S3/MinIO)                       |
| File delivery       | Authorize by resultId, then stream (local) or 302 presign (s3)          | No generic raw-key serve route                                 |
| Delete strategy     | Soft delete (deleted_at) + async cleanup                                | Avoids partial failure between DB and object store             |
| Checksum            | SHA-256 computed on upload                                              | Integrity verification                                         |
| File kind enum      | Broad: ab1, seq, fasta, pdf, txt, zip, qc_report                        | Avoids near-term migration                                     |
| ZIP download        | Streaming assembly                                                      | Memory-safe for large orders                                   |
| storage_key         | Generated from UUIDs, not filenames                                     | No user-controlled path segments                               |

## Files to Create/Modify

**Create:**

- `lib/db/migrations/012_reaction_results.sql`
- `lib/db/migrations/013_result_permissions.sql`
- `lib/storage/types.ts`
- `lib/storage/local.ts`
- `lib/storage/s3.ts`
- `lib/storage/mod.ts`
- `lib/domain/result.ts`
- `lib/domain/result-cleanup.ts`
- `routes/api/v1/orders/[orderId]/results/upload.ts`
- `routes/api/v1/results/[resultId]/download.ts`
- `routes/api/v1/results/[resultId].ts`
- `routes/api/v1/portal/results/[resultId]/download.ts`
- `routes/api/v1/portal/orders/[orderId]/results/download-all.ts`
- `islands/ResultUpload.tsx`

**Modify:**

- `deno.json` — add AWS SDK imports
- `lib/domain/order.ts` — add result-exists check in replacePortalOrderChildren
- `routes/(dashboard)/orders/[id]/index.tsx` — add results upload section
- `routes/portal/my-orders/[id].tsx` — add results download section

## Verification

1. `deno fmt && deno task check` passes
2. `deno task test` passes (unit + integration tests for new domain functions)
3. `deno task migrate` applies 012 + 013
4. Existing orders get reaction rows backfilled
5. New portal orders create reaction rows transactionally
6. Staff can upload .ab1/.seq from order detail page
7. Portal customers see results on orders with uploaded files
8. Download links return correct files (local dev + s3 staging)
9. "Download All" produces a valid streaming ZIP
10. Soft-deleted results are hidden from portal and staff
11. Portal users cannot access other customers' results
12. Editing an order with results is blocked with clear error
13. Audit log records upload and delete events
