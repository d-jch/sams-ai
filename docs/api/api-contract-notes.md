# SAMS API Contract Notes

Source-derived contract notes for `/api/v1/*`. Generated from handler source
code, domain logic, middleware, and error classes. Not an OpenAPI spec — use
this as the factual basis for one.

**Generated**: 2026-06-19 **Source commit**: HEAD (uncommitted working tree)

---

## 1. Endpoint Inventory

### Health

| Method | Path             | Auth | Permission | Handler File              |
| ------ | ---------------- | ---- | ---------- | ------------------------- |
| GET    | `/api/v1/health` | None | —          | `routes/api/v1/health.ts` |

### Customers

| Method | Path                    | Auth    | Permission        | Handler File                       |
| ------ | ----------------------- | ------- | ----------------- | ---------------------------------- |
| GET    | `/api/v1/customers`     | Session | `customer:read`   | `routes/api/v1/customers/index.ts` |
| POST   | `/api/v1/customers`     | Session | `customer:create` | `routes/api/v1/customers/index.ts` |
| GET    | `/api/v1/customers/:id` | Session | `customer:read`   | `routes/api/v1/customers/[id].ts`  |
| PATCH  | `/api/v1/customers/:id` | Session | `customer:update` | `routes/api/v1/customers/[id].ts`  |
| DELETE | `/api/v1/customers/:id` | Session | `customer:delete` | `routes/api/v1/customers/[id].ts`  |

### Orders

| Method | Path                        | Auth    | Permission     | Handler File                          |
| ------ | --------------------------- | ------- | -------------- | ------------------------------------- |
| GET    | `/api/v1/orders`            | Session | `order:read`   | `routes/api/v1/orders/index.ts`       |
| POST   | `/api/v1/orders`            | Session | `order:create` | `routes/api/v1/orders/index.ts`       |
| GET    | `/api/v1/orders/:id`        | Session | `order:read`   | `routes/api/v1/orders/[id].ts`        |
| PATCH  | `/api/v1/orders/:id`        | Session | `order:update` | `routes/api/v1/orders/[id].ts`        |
| POST   | `/api/v1/orders/:id/return` | Session | `order:update` | `routes/api/v1/orders/[id]/return.ts` |

### Samples

| Method | Path                            | Auth    | Permission      | Handler File                              |
| ------ | ------------------------------- | ------- | --------------- | ----------------------------------------- |
| GET    | `/api/v1/samples`               | Session | `sample:read`   | `routes/api/v1/samples/index.ts`          |
| POST   | `/api/v1/samples`               | Session | `sample:create` | `routes/api/v1/samples/index.ts`          |
| GET    | `/api/v1/samples/:id`           | Session | `sample:read`   | `routes/api/v1/samples/[id].ts`           |
| PATCH  | `/api/v1/samples/:id`           | Session | `sample:update` | `routes/api/v1/samples/[id].ts`           |
| POST   | `/api/v1/samples/:id`           | Session | `sample:update` | `routes/api/v1/samples/[id].ts`           |
| GET    | `/api/v1/samples/barcode/:code` | Session | `sample:read`   | `routes/api/v1/samples/barcode/[code].ts` |

### Results

| Method | Path                                     | Auth    | Permission      | Handler File                                       |
| ------ | ---------------------------------------- | ------- | --------------- | -------------------------------------------------- |
| POST   | `/api/v1/orders/:orderId/results/upload` | Session | `result:upload` | `routes/api/v1/orders/[orderId]/results/upload.ts` |
| GET    | `/api/v1/results/:resultId`              | Session | `result:read`   | `routes/api/v1/results/[resultId].ts`              |
| DELETE | `/api/v1/results/:resultId`              | Session | `result:delete` | `routes/api/v1/results/[resultId].ts`              |
| GET    | `/api/v1/results/:resultId/download`     | Session | `result:read`   | `routes/api/v1/results/[resultId]/download.ts`     |

### Portal (Customer-Scoped)

| Method | Path                                                  | Auth    | Permission | Handler File                                                    |
| ------ | ----------------------------------------------------- | ------- | ---------- | --------------------------------------------------------------- |
| POST   | `/api/v1/portal/orders/:orderId/delete`               | Session | Ownership  | `routes/api/v1/portal/orders/[orderId]/delete.ts`               |
| GET    | `/api/v1/portal/orders/:orderId/results/download-all` | Session | Ownership  | `routes/api/v1/portal/orders/[orderId]/results/download-all.ts` |
| GET    | `/api/v1/portal/results/:resultId/download`           | Session | Ownership  | `routes/api/v1/portal/results/[resultId]/download.ts`           |

**Total: 21 endpoints** (1 public + 20 authenticated)

---

## 2. Authentication

### Mechanism

- Cookie-based sessions via `sams_session` (HttpOnly, SameSite=Strict, Secure in
  production).
- 8-hour TTL stored in DB `sessions` table.
- API middleware (`routes/api/v1/_middleware.ts`) delegates to `apiAuth` for all
  paths except `/api/v1/health`.

### Unauthenticated Responses

| Condition               | HTTP | Body                                                                      |
| ----------------------- | ---- | ------------------------------------------------------------------------- |
| No cookie               | 401  | `{ error: { code: "UNAUTHORIZED", message: "Authentication required" } }` |
| Expired/invalid session | 401  | `{ error: { code: "UNAUTHORIZED", message: "Session expired" } }`         |

### Session State

On success, `ctx.state.user` is populated with:

```typescript
interface User {
  id: string;
  username: string;
  email: string;
  displayName: string;
  permissions: string[];
}
```

---

## 3. Permission Model

### Checking Pattern

API routes use inline `hasPermission()` checks (not middleware-level). Each
handler checks the specific permission needed and returns 403 if missing.

```typescript
if (!hasPermission(ctx.state.user!.permissions, "sample:read")) {
  return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
}
```

### Permission Resolution (from `lib/auth/rbac.ts`)

1. `*` — superadmin, matches everything
2. Exact match — e.g. `sample:read`
3. Wildcard resource — e.g. `sample:*` matches all `sample:*` permissions

### Permission Matrix

| Resource | Create            | Read            | Update            | Delete            | Upload          |
| -------- | ----------------- | --------------- | ----------------- | ----------------- | --------------- |
| Customer | `customer:create` | `customer:read` | `customer:update` | `customer:delete` | —               |
| Order    | `order:create`    | `order:read`    | `order:update`    | —                 | —               |
| Sample   | `sample:create`   | `sample:read`   | `sample:update`   | —                 | —               |
| Result   | —                 | `result:read`   | —                 | `result:delete`   | `result:upload` |

### Portal Endpoints

Portal endpoints do NOT use permission strings. They use ownership verification:
the handler looks up the customer linked to the authenticated user's `user_id`,
then verifies the resource belongs to that customer. Returns 404 (not 403) on
ownership failure to avoid information leakage.

---

## 4. Request/Response Conventions

### Envelope Shapes

**Paginated list** (GET collection endpoints):

```json
{
  "data": [ ... ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "totalPages": 5
  }
}
```

**Single resource** (GET/POST/PATCH/PUT individual):

```json
{ "data": { ... } }
```

**Create success**: Returns `{ "data": { ... } }` with HTTP 201.

**Delete success**: Returns `{ "data": { success: true } }` (customers) or
`{ "data": { deleted: true } }` (results) with HTTP 200.

**Action success** (return, portal delete): Returns `{ "success": true }` with
HTTP 200. Note: this is a flat shape, NOT wrapped in `data`.

### Content Types

- Request: `application/json` for all non-upload endpoints.
- Upload: `multipart/form-data` (result file upload only).
- Response: `application/json` for all endpoints except file downloads.

### Request ID

Every response includes `X-Request-Id` header (UUID, set by global middleware in
`main.ts`). Error responses also include `requestId` in the JSON body.

---

## 5. Pagination & Filtering

### Pagination Parameters

All list endpoints accept:

| Param   | Type | Default | Min | Max | Notes                    |
| ------- | ---- | ------- | --- | --- | ------------------------ |
| `page`  | int  | 1       | 1   | —   | Page number              |
| `limit` | int  | 20      | 1   | 100 | Items per page (clamped) |

Implemented in `lib/pagination.ts` — `paginateParams()` clamps limit to [1,
100].

### Customer Filters (`GET /api/v1/customers`)

| Param  | Type   | Description                                             |
| ------ | ------ | ------------------------------------------------------- |
| `type` | string | Exact match on `customers.type`                         |
| `q`    | string | ILIKE search on `name`, `customer_code`, `contact_name` |

Default sort: `created_at DESC`. No custom sort params exposed.

### Order Filters (`GET /api/v1/orders`)

| Param        | Type   | Description                                                            |
| ------------ | ------ | ---------------------------------------------------------------------- |
| `status`     | string | Exact match on `orders.status`                                         |
| `customerId` | UUID   | Exact match on `orders.customer_id`                                    |
| `priority`   | string | Exact match on `orders.priority`                                       |
| `q`          | string | ILIKE search on `order_code`, `contact_name`, `notes`, customer `name` |

Default: excludes `draft` orders when no status filter. Sort: `created_at DESC`.

### Sample Filters (`GET /api/v1/samples`)

| Param        | Type   | Description                                             |
| ------------ | ------ | ------------------------------------------------------- |
| `status`     | string | Exact match on `samples.status`                         |
| `customerId` | UUID   | Exact match on `samples.customer_id`                    |
| `orderId`    | UUID   | Exact match on `samples.order_id`                       |
| `q`          | string | ILIKE search on `sample_code`, `barcode`, `sample_name` |
| `sort`       | string | Sort field (see allowed values below)                   |
| `order`      | string | `asc` or `desc` (default `desc`)                        |

Default: excludes `draft` samples when no status filter.

**Allowed sort fields**: `created_at`, `updated_at`, `sample_code`, `status`,
`sample_name`. Any other value falls back to `created_at`.

---

## 6. Detailed Endpoint Behavior

### `GET /api/v1/health`

- **Auth**: None (public, bypassed in middleware)
- **Response**: `{ "status": "ok", "timestamp": "2026-06-19T12:00:00.000Z" }`
- **Status**: Always 200

### `POST /api/v1/customers`

- **Required body**: `{ name: string }` (validated in domain layer, throws
  `ValidationError` if missing)
- **Optional fields**: `type`, `contactName`, `contactEmail`, `contactPhone`,
  `address` (object), `billingInfo` (object), `contractType`, `notes`
- **Auto-generated**: `customerCode` (format `CUST-NNNNN`), `createdBy`,
  `updatedAt`
- **Returns**: 201 with `{ data: Customer }`

### `PATCH /api/v1/customers/:id`

- **Body**: Partial customer fields (any subset of updatable fields)
- **Updatable fields**: `name`, `type`, `contactName`, `contactEmail`,
  `contactPhone`, `address`, `billingInfo`, `contractType`, `notes`, `isActive`
- **Returns**: 200 with updated customer

### `DELETE /api/v1/customers/:id`

- **Behavior**: Soft delete (sets `deleted_at = now()`)
- **Returns**: `{ "data": { "success": true } }`

### `POST /api/v1/orders`

- **Required body**: `{ customerId: string }`
- **Optional fields**: `dueDate`, `priority` (default `"normal"`),
  `contactName`, `contactEmail`, `contactPhone`, `notes`, `items[]`
- **Items array shape**:
  ```typescript
  {
    serviceType: string;    // required
    serviceName: string;    // required
    description?: string;
    quantity?: number;      // default 1
    unitPrice?: number;
    sequencingConfig?: Record<string, unknown>;
  }
  ```
- **Auto-generated**: `orderCode` (format `ORD-YYYYMMDD-NNNN`)
- **Initial status**: `draft` (not visible in list by default)

### `PATCH /api/v1/orders/:id`

- **Body**: `{ status: OrderStatus }` — transitions order status
- **Valid transitions** (from `lib/domain/order.ts`):
  - `draft` → `submitted`, `quoted`, `confirmed`, `cancelled`
  - `submitted` → `draft`, `cancelled`
  - `quoted` → `confirmed`, `cancelled`
  - `confirmed` → `in_progress`, `cancelled`
  - `in_progress` → `completed`, `cancelled`
  - `completed` → `invoiced`
  - `invoiced` → `paid`
  - `paid` → (terminal)
  - `cancelled` → (terminal)
- **Side effects**: Setting `completed` auto-sets
  `completed_date = CURRENT_DATE`
- **Returns 400** if body has no `status` field (returns
  `{ error: { code: "BAD_REQUEST" } }`)
- **Returns 409** on invalid transition

### `POST /api/v1/orders/:id/return`

- **Permission**: `order:update`
- **Behavior**: Staff returns a submitted order to draft. Resets order status to
  `draft`, clears `order_date`, resets related samples from `submitted` to
  `draft`.
- **Preconditions**: Order must exist and be in `submitted` status. No samples
  may have progressed past `submitted` status.
- **Returns**: `{ "success": true }` on success
- **Errors**: 404 if not found, 409 if samples already received

### `POST /api/v1/samples`

- **Required body**: `{ customerId: string, sampleTypeId: number }`
- **Optional fields**: `sampleName`, `organism`, `collectionDate`,
  `collectionSite`, `volumeUl`, `concentrationNgUl`, `massNg`, `orderId`,
  `metadata` (object)
- **Auto-generated**: `sampleCode` (format `SAM-YYYYMMDD-NNNN`), `barcode`
  (defaults to sampleCode)
- **Initial status**: `registered`

### `PATCH /api/v1/samples/:id`

- **Body with `status`**: Transitions sample status. Optional `notes` field.
- **Body without `status`**: Updates sample fields directly.
- **Updatable fields**: `sampleName`, `sampleTypeId`, `organism`,
  `collectionDate`, `collectionSite`, `volumeUl`, `concentrationNgUl`, `massNg`,
  `a260_280`, `a260_230`, `rinScore`, `storageLocationId`, `storageCondition`,
  `metadata`
- **Returns 400** if body has no valid fields
- **Sample status transitions** (from `lib/domain/sample.ts`):
  - `draft` → `submitted`
  - `submitted` → `received`
  - `registered` → `received`
  - `received` → `qc_pending`
  - `qc_pending` → `qc_passed`, `qc_failed`
  - `qc_passed` → `in_storage`
  - `qc_failed` → `in_storage`, `destroyed`
  - `in_storage` → `in_prep`, `returned`
  - `in_prep` → `sequencing`
  - `sequencing` → `analysis`
  - `analysis` → `completed`
  - `completed` → `archived`
  - `archived` → `destroyed`
  - `destroyed` → (terminal)
  - `returned` → (terminal)
- **Side effects on `received`**: Sets `received_date = now()`, `received_by`
- **Side effects on `qc_passed`/`qc_failed`**: Sets `qc_status`, `qc_date`,
  `qc_by`

### `POST /api/v1/samples/:id` (Action Endpoint)

- **Body**: `{ action: string, ...params }`
- **Action `custody`**: Records chain-of-custody event
  - Fields: `eventType` (required), `fromLocationId`, `toLocationId`, `notes`
  - Returns: 201 with `{ data: { ok: true } }`
- **Action `qc`**: Records QC result
  - Fields: `qcType` (required), `method`, `resultValue`, `resultUnit`,
    `passThreshold`, `passFail`, `notes`
  - Returns: 201 with `{ data: QCResult }`
- **Unknown action**: Returns 400 with
  `{ error: { code: "BAD_REQUEST", message: "Unknown action. Use 'custody' or 'qc'." } }`

### `GET /api/v1/samples/barcode/:code`

- **Behavior**: Looks up sample by exact barcode match
- **Returns**: 404 with
  `{ error: { code: "NOT_FOUND", message: "No sample with that barcode" } }` if
  not found

### `POST /api/v1/orders/:orderId/results/upload`

- **Content-Type**: `multipart/form-data`
- **Required fields**: `reactionId` (string), `fileKind` (string), `file` (File)
- **Optional fields**: `notes` (string)
- **Max file size**: 50 MB (52,428,800 bytes). Error message is in Chinese:
  `"文件大小超出限制：最大 50 MB，当前 N MB"`
- **Allowed file kinds**: `ab1`, `seq`, `fasta`, `pdf`, `txt`, `zip`,
  `qc_report`
- **Validation**: Reaction must exist and belong to the specified order
- **Storage**: SHA-256 checksum computed client-side. Storage provider
  determined by `STORAGE_DRIVER` env var (`local` or `s3`).
- **Returns**: 201 with `{ data: ReactionResult }`

### `GET /api/v1/results/:resultId/download`

- **S3 storage**: Returns 302 redirect to presigned URL
- **Local storage**: Streams file with `Content-Disposition: attachment` header

### `DELETE /api/v1/results/:resultId`

- **Behavior**: Soft delete (sets `deleted_at`, `deleted_by`)
- **Returns**: `{ "data": { "deleted": true } }`

### Portal Endpoints

#### `POST /api/v1/portal/orders/:orderId/delete`

- **Ownership check**: Looks up customer by `user_id`, then verifies order
  belongs to that customer and is in `draft` status.
- **Behavior**: Hard delete (cascade deletes samples, reactions, result files,
  order items, then the order itself)
- **Returns**: `{ "success": true }` (flat, not wrapped in `data`)
- **Errors**: 404 if customer not found, order not found, or order not a draft

#### `GET /api/v1/portal/orders/:orderId/results/download-all`

- **Ownership check**: Joins orders → customers, verifies `c.user_id = user.id`
- **Behavior**: Collects all non-deleted result files for the order, creates an
  in-memory ZIP archive organized as `{sampleName}/{primerName}/{filename}`
- **Returns**: `application/zip` with
  `Content-Disposition: attachment;
  filename="results-{orderId}.zip"`
- **Errors**: 404 if order not found or no results available (code:
  `NO_RESULTS`)

#### `GET /api/v1/portal/results/:resultId/download`

- **Ownership check**: Joins result_files → orders → customers, verifies
  `c.user_id = user.id`
- **Behavior**: Same as staff download (S3 redirect or local stream)

---

## 7. Error Semantics

### Error Envelope

All API errors follow this shape (enforced by global error handler in
`main.ts`):

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable description",
    "requestId": "uuid"
  }
}
```

Some errors include `details` (from `ValidationError` with details argument).

### Error Codes (from `lib/errors.ts`)

| Code               | HTTP Status | Class               | Source Trigger                                    |
| ------------------ | ----------- | ------------------- | ------------------------------------------------- |
| `NOT_FOUND`        | 404         | `NotFoundError`     | Entity not found in DB                            |
| `VALIDATION_ERROR` | 400         | `ValidationError`   | Missing required fields, invalid input            |
| `FORBIDDEN`        | 403         | `ForbiddenError`    | Missing permission (domain layer)                 |
| `UNAUTHORIZED`     | 401         | `UnauthorizedError` | No session / expired session (middleware)         |
| `CONFLICT`         | 409         | `ConflictError`     | Invalid status transition, post-result edit block |
| `HTTP_ERROR`       | varies      | Fresh `HttpError`   | Fresh framework errors                            |
| `INTERNAL`         | 500         | (catch-all)         | Unexpected errors                                 |

### Inline Error Codes (not from AppError)

Some handlers return error codes directly without throwing:

| Code             | HTTP | Where                                          |
| ---------------- | ---- | ---------------------------------------------- |
| `FORBIDDEN`      | 403  | Permission check failures (inline in handlers) |
| `BAD_REQUEST`    | 400  | Missing `status` in PATCH, unknown POST action |
| `NO_RESULTS`     | 404  | Portal download-all with no result files       |
| `INTERNAL_ERROR` | 500  | Portal delete handler catch block              |

### Error Handling Flow

1. Handler throws `AppError` subclass → caught by `/api` error handler in
   `main.ts` → returns structured JSON with `code`, `message`, `details`,
   `requestId`
2. Handler throws `Response` directly (e.g. `requirePermission`) → returned
   as-is
3. Handler returns `Response.json({ error: ... })` directly → no global handler
   involvement
4. Unexpected error → caught by `/api` error handler → returns `INTERNAL` with
   500

---

## 8. Data Shapes (Key Types)

### Customer

```typescript
{
  id: string; // UUID
  customerCode: string; // "CUST-00001"
  name: string;
  type: string; // default "standard"
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  address: Record<string, unknown> | null;
  billingInfo: Record<string, unknown> | null;
  contractType: string | null;
  isActive: boolean;
  notes: string | null;
  createdAt: string; // ISO-8601
  updatedAt: string;
  createdBy: string; // UUID
  updatedBy: string;
  deletedAt: string | null;
  metadata: Record<string, unknown>;
}
```

**GET by ID** also returns `contacts: CustomerContact[]`.

### Order

```typescript
{
  id: string; // UUID
  orderCode: string; // "ORD-20260619-0001"
  customerId: string; // UUID
  status: OrderStatus; // see enum
  orderDate: string | null;
  dueDate: string | null;
  completedDate: string | null;
  quoteAmount: number | null;
  quoteCurrency: string; // default "CNY"
  quoteNotes: string | null;
  quoteValidUntil: string | null;
  priority: string; // default "normal"
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  deliveryMethod: string | null;
  deliveryAddress: Record<string, unknown> | null;
  trackingNumber: string | null;
  notes: string | null;
  internalNotes: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
  deletedAt: string | null;
  metadata: Record<string, unknown>;
}
```

**OrderStatus enum**:
`draft | submitted | quoted | confirmed | in_progress |
completed | cancelled | invoiced | paid`

**GET by ID** also returns `customer` (summary) and `items: OrderItem[]`.
**List** also returns `customer` (summary) per row.

### Sample

```typescript
{
  id: string; // UUID
  sampleCode: string; // "SAM-20260619-0001"
  barcode: string; // defaults to sampleCode
  barcodeType: string; // default "CODE128"
  sampleTypeId: number; // FK to sample_types
  sampleName: string | null;
  organism: string | null;
  status: SampleStatus; // see enum
  parentId: string | null;
  relationshipType: string | null;
  orderId: string | null;
  orderItemId: string | null;
  customerId: string;
  collectionDate: string | null;
  collectionSite: string | null;
  receivedDate: string | null;
  receivedBy: string | null;
  volumeUl: number | null;
  concentrationNgUl: number | null;
  massNg: number | null;
  a260_280: number | null;
  a260_230: number | null;
  rinScore: number | null;
  integrityStatus: string | null;
  storageLocationId: string | null;
  storageCondition: string | null;
  storageDate: string | null;
  qcStatus: string;
  qcDate: string | null;
  qcBy: string | null;
  qcNotes: string | null;
  expiryDate: string | null;
  disposedDate: string | null;
  disposedBy: string | null;
  disposalMethod: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
  deletedAt: string | null;
  metadata: Record<string, unknown>;
}
```

**SampleStatus enum**:
`draft | submitted | registered | received | qc_pending |
qc_passed | qc_failed | in_storage | in_prep | sequencing | analysis |
completed | archived | destroyed | returned`

**GET by ID** also returns `sampleType`, `customer`, `storageLocation`, `parent`
(summary objects).

### ReactionResult

```typescript
{
  id: string; // UUID
  reactionId: string; // UUID FK to order_item_reactions
  orderId: string; // UUID FK to orders
  fileKind: string; // "ab1"|"seq"|"fasta"|"pdf"|"txt"|"zip"|"qc_report"
  originalFilename: string;
  storageProvider: string; // "local" or "s3"
  storageBucket: string | null;
  storageKey: string;
  mimeType: string;
  fileSizeBytes: number;
  checksumSha256: string;
  uploadedBy: string; // UUID
  uploadedAt: string;
  deletedAt: string | null;
  deletedBy: string | null;
  notes: string | null;
  metadata: Record<string, unknown>;
}
```

---

## 9. Soft Delete Behavior

All major entities use soft delete (`deleted_at` column):

- **Customers**: `DELETE /api/v1/customers/:id` sets `deleted_at = now()`
- **Results**: `DELETE /api/v1/results/:resultId` sets `deleted_at = now()`
- **Orders**: Portal delete is a HARD delete (cascade). Staff has no delete
  endpoint.
- **Samples**: No delete endpoint exposed via API.

All list/get queries filter `WHERE deleted_at IS NULL`.

---

## 10. Portal Customer-Scoped Behavior

Portal API endpoints verify resource ownership rather than using permission
strings:

1. Look up `customers` row where `user_id = authenticated_user.id`
2. Verify the target resource belongs to that customer
3. Return 404 (not 403) on mismatch to prevent enumeration

**Ownership patterns**:

- Order delete: `orders.customer_id = customer.id AND status = 'draft'`
- Download all results: `orders.customer_id = customer.id` via join
- Single result download: `result_files → orders → customers.user_id = user.id`

**Portal delete is destructive**: Unlike soft-delete for customers/results,
portal order deletion hard-deletes the order and all child records (samples,
order items, reactions, result files) in a transaction.

---

## 11. Known Gaps & Inconsistencies

### Missing Endpoints

| Gap                                              | Notes                                                                      |
| ------------------------------------------------ | -------------------------------------------------------------------------- |
| No `PATCH /api/v1/orders/:id` for general fields | Only `status` transitions supported; no update to `dueDate`, `notes`, etc. |
| No `DELETE /api/v1/orders/:id`                   | Staff has no order delete (only portal draft delete)                       |
| No `DELETE /api/v1/samples/:id`                  | No sample delete endpoint at all                                           |
| No `GET /api/v1/samples/:id/chain`               | Chain-of-custody only available via dashboard UI                           |
| No `GET /api/v1/customers/:id/contacts`          | Contacts embedded in GET by ID, no separate CRUD                           |
| No `GET /api/v1/users/*`                         | User management is dashboard-only                                          |
| No `GET /api/v1/orders/:id/items`                | Items embedded in GET by ID, no separate endpoint                          |
| No bulk operations                               | All endpoints are single-resource                                          |

### Inconsistencies

| Issue                                                                                                           | Location                                                           |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `POST /api/v1/orders/:id/return` returns `{ success: true }` (flat)                                             | Should be `{ data: { success: true } }` for consistency            |
| Portal delete returns `{ success: true }` (flat)                                                                | Same inconsistency                                                 |
| `FORBIDDEN` response shape varies: some include `message`, some don't                                           | `customers/index.ts` omits message; `samples/index.ts` includes it |
| Order PATCH returns `{ error: { code: "BAD_REQUEST" } }` without `message`                                      | `orders/[id].ts:30`                                                |
| Customer delete returns `{ data: { success: true } }` while result delete returns `{ data: { deleted: true } }` | Different field names for same concept                             |
| `listOrders` excludes drafts by default; `listSamples` excludes drafts by default                               | Not documented in query params                                     |
| Sample PATCH `notes` field is consumed but not passed to `updateSample`                                         | `samples/[id].ts:38` — notes extracted but discarded               |

### Security Notes

- Upload size limit is 50 MB, enforced in handler (not middleware). Error
  message is in Chinese.
- Portal endpoints return 404 on ownership failure (good — prevents
  enumeration).
- No rate limiting on API endpoints (rate limiting exists for login only).
- No `Content-Type` validation on JSON request bodies (handlers call
  `ctx.req.json()` which may fail with unhelpful errors on non-JSON bodies).

---

## 12. Maintenance Workflow

### Adding a New Endpoint

1. Create handler file in `routes/api/v1/<resource>/`
2. Use `define.handlers({ ... })` pattern
3. Check permissions with
   `hasPermission(ctx.state.user!.permissions, "resource:action")`
4. Return `Response.json({ data: ... })` for success
5. Throw `AppError` subclasses or return inline error JSON for failures
6. Domain logic goes in `lib/domain/<resource>.ts`
7. Run `deno fmt && deno task check`

### Modifying Status Transitions

1. Update `VALID_TRANSITIONS` / `VALID_ORDER_TRANSITIONS` map in domain file
2. The transition function validates before updating
3. Side effects (dates, audit) are handled in the same transaction

### Schema Changes

1. Add migration file `lib/db/migrations/0NN_description.sql`
2. Run `deno task migrate`
3. Update `rowToXxx()` mapper in domain file
4. Update domain type in `lib/domain/types.ts`

---

## Appendix: File Locations

| Component            | Path                           |
| -------------------- | ------------------------------ |
| API middleware       | `routes/api/v1/_middleware.ts` |
| Global error handler | `main.ts` (lines 11-51)        |
| Auth middleware      | `lib/auth/middleware.ts`       |
| RBAC helpers         | `lib/auth/rbac.ts`             |
| Error classes        | `lib/errors.ts`                |
| Pagination helpers   | `lib/pagination.ts`            |
| Domain types         | `lib/domain/types.ts`          |
| Customer domain      | `lib/domain/customer.ts`       |
| Order domain         | `lib/domain/order.ts`          |
| Sample domain        | `lib/domain/sample.ts`         |
| Result domain        | `lib/domain/result.ts`         |
| State/define         | `utils.ts`                     |
