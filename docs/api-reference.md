# SAMS API Reference

Base URL: `/api/v1`

All endpoints require authentication via `sams_session` cookie. Returns JSON
responses with consistent error format:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable message",
    "requestId": "uuid"
  }
}
```

---

## Health Check

### `GET /api/v1/health`

No auth required.

**Response:** `{ "status": "ok", "timestamp": "ISO-8601" }`

---

## Customers

### `GET /api/v1/customers`

Permission: `customer:read`

| Param   | Type   | Default | Description                |
| ------- | ------ | ------- | -------------------------- |
| `page`  | int    | 1       | Page number                |
| `limit` | int    | 20      | Items per page             |
| `type`  | string | —       | Filter by customer type    |
| `q`     | string | —       | Search name, code, contact |

### `POST /api/v1/customers`

Permission: `customer:create`

Body:
`{ name, type?, contactName?, contactEmail?, contactPhone?,
address?, billingInfo?, contractType?, notes? }`

### `GET /api/v1/customers/:id`

Permission: `customer:read`

### `PATCH /api/v1/customers/:id`

Permission: `customer:update`

Body: partial customer fields.

### `DELETE /api/v1/customers/:id`

Permission: `customer:delete` (soft delete)

---

## Orders

### `GET /api/v1/orders`

Permission: `order:read`

| Param        | Type   | Default | Description                                |
| ------------ | ------ | ------- | ------------------------------------------ |
| `page`       | int    | 1       | Page number                                |
| `limit`      | int    | 20      | Items per page                             |
| `status`     | string | —       | Filter by status                           |
| `customerId` | UUID   | —       | Filter by customer                         |
| `priority`   | string | —       | Filter by priority                         |
| `q`          | string | —       | Search code, contact, notes, customer name |

### `POST /api/v1/orders`

Permission: `order:create`

Body:
`{ customerId, dueDate?, priority?, contactName?, contactEmail?,
contactPhone?, notes?, items?[] }`

### `GET /api/v1/orders/:id`

Permission: `order:read`

### `PATCH /api/v1/orders/:id`

Permission: `order:update`

Body: `{ status }` — transitions order status.

### `POST /api/v1/orders/:id/return`

Permission: `order:update`

Returns a submitted order back to draft.

---

## Samples

### `GET /api/v1/samples`

Permission: `sample:read`

| Param        | Type   | Default      | Description                |
| ------------ | ------ | ------------ | -------------------------- |
| `page`       | int    | 1            | Page number                |
| `limit`      | int    | 20           | Items per page             |
| `status`     | string | —            | Filter by status           |
| `customerId` | UUID   | —            | Filter by customer         |
| `orderId`    | UUID   | —            | Filter by order            |
| `q`          | string | —            | Search code, barcode, name |
| `sort`       | string | `created_at` | Sort field                 |
| `order`      | string | `desc`       | Sort direction             |

### `POST /api/v1/samples`

Permission: `sample:create`

Body:
`{ sampleTypeId, customerId, sampleName?, organism?,
collectionDate?, collectionSite?, volumeUl?,
concentrationNgUl?, massNg?, orderId?, metadata? }`

### `GET /api/v1/samples/:id`

Permission: `sample:read`

### `PATCH /api/v1/samples/:id`

Permission: `sample:update`

Body: sample fields to update (excluding status).

### `POST /api/v1/samples/:id`

Permission: `sample:update`

Action-based endpoint. Body: `{ action, ...params }`

Actions:

- `custody` — record chain-of-custody event:
  `{ fromLocationId?,
  toLocationId?, notes? }`
- `qc` — record QC result:
  `{ qcType, method?, resultValue?,
  resultUnit?, passThreshold?, passFail?, notes? }`

Status transitions via `PATCH` with `{ status }`.

### `GET /api/v1/samples/barcode/:code`

Permission: `sample:read`

Lookup sample by barcode.

---

## Results

### `POST /api/v1/orders/:orderId/results/upload`

Permission: `result:upload`

Multipart form: `reactionId`, `fileKind`, `file`, `notes?`

Allowed file kinds: `ab1`, `seq`, `fasta`, `pdf`, `txt`, `zip`, `qc_report`

### `GET /api/v1/results/:resultId/download`

Permission: `result:read`

Downloads result file. S3: 302 redirect to presigned URL. Local: streams file.

### `DELETE /api/v1/results/:resultId`

Permission: `result:delete` (soft delete)

---

## Portal APIs

Portal endpoints are scoped to the authenticated customer's data.

### `POST /api/v1/portal/orders/:orderId/delete`

Deletes a draft order belonging to the customer.

### `GET /api/v1/portal/orders/:orderId/results/download-all`

Downloads all result files for an order as a ZIP archive.

### `GET /api/v1/portal/results/:resultId/download`

Downloads a single result file (ownership verified).

---

## Error Codes

| Code               | HTTP Status | Description             |
| ------------------ | ----------- | ----------------------- |
| `NOT_FOUND`        | 404         | Resource not found      |
| `VALIDATION_ERROR` | 400         | Invalid input           |
| `FORBIDDEN`        | 403         | Missing permission      |
| `UNAUTHORIZED`     | 401         | Authentication required |
| `CONFLICT`         | 409         | State conflict          |
| `HTTP_ERROR`       | varies      | Fresh HttpError         |
| `INTERNAL`         | 500         | Unexpected error        |
