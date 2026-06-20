import { execute as _execute, query, queryOne } from "../db/query.ts";
import { withTransaction } from "../db/transaction.ts";
import { paginatedResult, paginateParams } from "../pagination.ts";
import { ConflictError, NotFoundError, ValidationError } from "../errors.ts";
import { logAudit } from "../audit.ts";
import type {
  CustodyEvent,
  PaginatedResult,
  QCResult,
  Sample,
  SampleFilter,
  SampleStatus,
  SampleWithRelations,
} from "./types.ts";

const VALID_TRANSITIONS: Record<SampleStatus, SampleStatus[]> = {
  draft: ["submitted"],
  submitted: ["received"],
  registered: ["received"],
  received: ["qc_pending"],
  qc_pending: ["qc_passed", "qc_failed"],
  qc_passed: ["in_storage"],
  qc_failed: ["in_storage", "destroyed"],
  in_storage: ["in_prep", "returned"],
  in_prep: ["sequencing"],
  sequencing: ["analysis"],
  analysis: ["completed"],
  completed: ["archived"],
  archived: ["destroyed"],
  destroyed: [],
  returned: [],
};

// deno-lint-ignore no-explicit-any
function rowToSample(row: any): Sample {
  return {
    id: row.id,
    sampleCode: row.sample_code,
    barcode: row.barcode,
    barcodeType: row.barcode_type,
    sampleTypeId: row.sample_type_id,
    sampleName: row.sample_name,
    organism: row.organism,
    status: row.status,
    parentId: row.parent_id,
    relationshipType: row.relationship_type,
    orderId: row.order_id,
    orderItemId: row.order_item_id,
    customerId: row.customer_id,
    collectionDate: row.collection_date,
    collectionSite: row.collection_site,
    receivedDate: row.received_date,
    receivedBy: row.received_by,
    volumeUl: row.volume_ul,
    concentrationNgUl: row.concentration_ng_ul,
    massNg: row.mass_ng,
    a260_280: row.a260_280,
    a260_230: row.a260_230,
    rinScore: row.rin_score,
    integrityStatus: row.integrity_status,
    storageLocationId: row.storage_location_id,
    storageCondition: row.storage_condition,
    storageDate: row.storage_date,
    qcStatus: row.qc_status,
    qcDate: row.qc_date,
    qcBy: row.qc_by,
    qcNotes: row.qc_notes,
    expiryDate: row.expiry_date,
    disposedDate: row.disposed_date,
    disposedBy: row.disposed_by,
    disposalMethod: row.disposal_method,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    createdBy: row.created_by,
    updatedBy: row.updated_by,
    deletedAt: row.deleted_at,
    metadata: row.metadata,
  };
}

function validateTransition(current: SampleStatus, next: SampleStatus): void {
  const allowed = VALID_TRANSITIONS[current];
  if (!allowed || !allowed.includes(next)) {
    throw new ConflictError(
      `Cannot transition from '${current}' to '${next}'. Allowed: ${
        allowed?.join(", ") ?? "none"
      }`,
    );
  }
}

export async function listSamples(
  filter: SampleFilter,
): Promise<PaginatedResult<Sample>> {
  const { page, limit, offset } = paginateParams(
    String(filter.page),
    String(filter.limit),
  );

  const conditions: string[] = ["s.deleted_at IS NULL"];
  const args: unknown[] = [];
  let idx = 1;

  if (filter.status) {
    conditions.push(`s.status = $${idx++}`);
    args.push(filter.status);
  } else {
    conditions.push("s.status != 'draft'");
  }
  if (filter.customerId) {
    conditions.push(`s.customer_id = $${idx++}`);
    args.push(filter.customerId);
  }
  if (filter.orderId) {
    conditions.push(`s.order_id = $${idx++}`);
    args.push(filter.orderId);
  }
  if (filter.q) {
    conditions.push(
      `(s.sample_code ILIKE $${idx} OR s.barcode ILIKE $${idx} OR s.sample_name ILIKE $${idx})`,
    );
    args.push(`%${filter.q}%`);
    idx++;
  }
  if (filter.createdAfter) {
    conditions.push(`s.created_at >= $${idx++}`);
    args.push(filter.createdAfter);
  }
  if (filter.createdBefore) {
    conditions.push(`s.created_at <= $${idx++}`);
    args.push(filter.createdBefore);
  }

  const where = conditions.join(" AND ");

  const ALLOWED_SORT: Record<string, string> = {
    created_at: "s.created_at",
    updated_at: "s.updated_at",
    sample_code: "s.sample_code",
    status: "s.status",
    sample_name: "s.sample_name",
  };
  const sortField = ALLOWED_SORT[filter.sort ?? ""] ?? "s.created_at";
  const sortOrder = filter.order === "asc" ? "ASC" : "DESC";

  const countResult = await queryOne<{ count: string }>(
    `SELECT count(*)::text as count FROM samples s WHERE ${where}`,
    ...args,
  );
  const total = parseInt(countResult?.count ?? "0");

  // deno-lint-ignore no-explicit-any
  const rows = await query<any>(
    `SELECT s.* FROM samples s WHERE ${where} ORDER BY ${sortField} ${sortOrder} LIMIT $${idx++} OFFSET $${idx}`,
    ...args,
    limit,
    offset,
  );

  return paginatedResult(rows.map(rowToSample), total, page, limit);
}

export function isSampleReceivable(status: SampleStatus): boolean {
  return ["draft", "submitted", "registered"].includes(status);
}

export function normalizeSampleForReceiving(sample: Sample): {
  sample: Sample;
  alreadyReceived: boolean;
} {
  if (sample.status === "received") {
    return { sample, alreadyReceived: true };
  }

  if (!isSampleReceivable(sample.status)) {
    throw new ConflictError(
      `Sample cannot be received from status '${sample.status}'`,
    );
  }

  return { sample, alreadyReceived: false };
}

export async function getSampleById(id: string): Promise<SampleWithRelations> {
  // deno-lint-ignore no-explicit-any
  const row = await queryOne<any>`
    SELECT s.*, st.name as type_name, st.category as type_category,
           c.name as customer_name, c.customer_code, c.contact_name as customer_contact_name,
           sl.location_code, sl.name as location_name,
           p.sample_code as parent_code, p.barcode as parent_barcode
    FROM samples s
    LEFT JOIN sample_types st ON st.id = s.sample_type_id
    LEFT JOIN customers c ON c.id = s.customer_id
    LEFT JOIN storage_locations sl ON sl.id = s.storage_location_id
    LEFT JOIN samples p ON p.id = s.parent_id
    WHERE s.id = ${id} AND s.deleted_at IS NULL
  `;
  if (!row) throw new NotFoundError("Sample", id);

  const sample = rowToSample(row);
  return {
    ...sample,
    sampleType: row.type_name
      ? {
        id: sample.sampleTypeId,
        name: row.type_name,
        category: row.type_category,
      }
      : undefined,
    customer: row.customer_name
      ? {
        id: sample.customerId,
        name: row.customer_name,
        customerCode: row.customer_code,
        contactName: row.customer_contact_name ?? null,
      }
      : undefined,
    storageLocation: row.location_code
      ? {
        id: sample.storageLocationId!,
        locationCode: row.location_code,
        name: row.location_name,
      }
      : undefined,
    parent: row.parent_code
      ? {
        id: sample.parentId!,
        sampleCode: row.parent_code,
        barcode: row.parent_barcode,
      }
      : undefined,
  };
}

export async function createSample(
  input: {
    sampleName?: string;
    sampleTypeId: number;
    organism?: string;
    customerId: string;
    collectionDate?: string;
    collectionSite?: string;
    volumeUl?: number;
    concentrationNgUl?: number;
    massNg?: number;
    orderId?: string;
    metadata?: Record<string, unknown>;
  },
  userId: string,
): Promise<Sample> {
  if (!input.customerId) throw new ValidationError("Customer ID is required");
  if (!input.sampleTypeId) {
    throw new ValidationError("Sample type ID is required");
  }

  const codeRow = await queryOne<{ code: string }>`
    SELECT 'SAM-' || TO_CHAR(now(), 'YYYYMMDD') || '-' || LPAD(nextval('sample_code_seq')::text, 4, '0') as code
  `;
  const sampleCode = codeRow!.code;

  const barcode = sampleCode;

  const row = await withTransaction(async (client) => {
    // deno-lint-ignore no-explicit-any
    const result = await client.queryObject<any>(
      `INSERT INTO samples (sample_code, barcode, sample_type_id, sample_name, organism, customer_id, collection_date, collection_site, volume_ul, concentration_ng_ul, mass_ng, order_id, status, created_by, updated_by, metadata)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'registered', $13, $13, $14)
       RETURNING *`,
      [
        sampleCode,
        barcode,
        input.sampleTypeId,
        input.sampleName ?? null,
        input.organism ?? null,
        input.customerId,
        input.collectionDate ?? null,
        input.collectionSite ?? null,
        input.volumeUl ?? null,
        input.concentrationNgUl ?? null,
        input.massNg ?? null,
        input.orderId ?? null,
        userId,
        input.metadata ? JSON.stringify(input.metadata) : "{}",
      ],
    );
    return result.rows[0];
  });

  await logAudit({
    userId,
    action: "CREATE",
    entityType: "sample",
    entityId: row.id,
  });

  return rowToSample(row);
}

export async function transitionSampleStatus(
  id: string,
  newStatus: SampleStatus,
  userId: string,
  _notes?: string,
  { allowSameStatus = false }: { allowSameStatus?: boolean } = {},
): Promise<Sample> {
  return await withTransaction(async (client) => {
    // deno-lint-ignore no-explicit-any
    const existingResult = await client.queryObject<any>({
      text: "SELECT * FROM samples WHERE id = $1 AND deleted_at IS NULL",
      args: [id],
    });
    const existing = existingResult.rows[0];
    if (!existing) throw new NotFoundError("Sample", id);

    if (!(allowSameStatus && existing.status === newStatus)) {
      validateTransition(existing.status as SampleStatus, newStatus);
    } else {
      return rowToSample(existing);
    }

    const updates: string[] = [
      "status = $1",
      "updated_by = $2",
      "updated_at = now()",
    ];
    const args: unknown[] = [newStatus, userId];

    if (newStatus === "received") {
      updates.push("received_date = now()", "received_by = $3");
      args.push(userId);
    }
    if (newStatus === "qc_passed" || newStatus === "qc_failed") {
      updates.push("qc_status = $3", "qc_date = now()", "qc_by = $4");
      args.push(newStatus === "qc_passed" ? "passed" : "failed", userId);
    }

    args.push(id);
    // deno-lint-ignore no-explicit-any
    const rowResult = await client.queryObject<any>({
      text: `UPDATE samples SET ${
        updates.join(", ")
      } WHERE id = $${args.length} RETURNING *`,
      args,
    });
    const row = rowResult.rows[0];

    if (newStatus === "received" || existing.status === "received") {
      await client.queryObject({
        text:
          `INSERT INTO audit_log (user_id, action, entity_type, entity_id, changes)
               VALUES ($1, $2, $3, $4, $5)`,
        args: [
          userId,
          "STATUS_CHANGE",
          "sample",
          id,
          JSON.stringify({ status: { old: existing.status, new: newStatus } }),
        ],
      });
    }

    return rowToSample(row);
  });
}

export async function recordCustodyEvent(
  sampleId: string,
  eventType: string,
  userId: string,
  options?: {
    fromLocationId?: string;
    toLocationId?: string;
    notes?: string;
  },
): Promise<void> {
  await withTransaction(async (client) => {
    await client.queryObject({
      text:
        `INSERT INTO sample_custody_events (sample_id, event_type, from_location, to_location, performed_by, notes)
             VALUES ($1, $2, $3, $4, $5, $6)`,
      args: [
        sampleId,
        eventType,
        options?.fromLocationId ?? null,
        options?.toLocationId ?? null,
        userId,
        options?.notes ?? null,
      ],
    });

    await client.queryObject({
      text:
        `INSERT INTO audit_log (user_id, action, entity_type, entity_id, changes)
             VALUES ($1, $2, $3, $4, $5)`,
      args: [
        userId,
        "CUSTODY_EVENT",
        "sample",
        sampleId,
        JSON.stringify({
          eventType,
          from: options?.fromLocationId,
          to: options?.toLocationId,
        }),
      ],
    });
  });
}

export async function getCustodyChain(
  sampleId: string,
): Promise<CustodyEvent[]> {
  // deno-lint-ignore no-explicit-any
  const rows = await query<any>`
    SELECT * FROM sample_custody_events WHERE sample_id = ${sampleId} ORDER BY performed_at ASC
  `;
  // deno-lint-ignore no-explicit-any
  return rows.map((r: any) => ({
    id: Number(r.id),
    sampleId: r.sample_id,
    eventType: r.event_type,
    fromLocationId: r.from_location,
    toLocationId: r.to_location,
    performedBy: r.performed_by,
    performedAt: r.performed_at,
    notes: r.notes,
    metadata: r.metadata,
  }));
}

export async function recordQCResult(
  sampleId: string,
  result: {
    qcType: string;
    method?: string;
    resultValue?: number;
    resultUnit?: string;
    passThreshold?: number;
    passFail?: string;
    notes?: string;
  },
  userId: string,
): Promise<QCResult> {
  return await withTransaction(async (client) => {
    // deno-lint-ignore no-explicit-any
    const insertResult = await client.queryObject<any>({
      text:
        `INSERT INTO sample_qc_results (sample_id, qc_type, method, result_value, result_unit, pass_threshold, pass_fail, performed_by, notes)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
             RETURNING *`,
      args: [
        sampleId,
        result.qcType,
        result.method ?? null,
        result.resultValue ?? null,
        result.resultUnit ?? null,
        result.passThreshold ?? null,
        result.passFail ?? null,
        userId,
        result.notes ?? null,
      ],
    });
    const row = insertResult.rows[0];

    await client.queryObject({
      text:
        `INSERT INTO audit_log (user_id, action, entity_type, entity_id, changes)
             VALUES ($1, $2, $3, $4, $5)`,
      args: [
        userId,
        "QC_RECORDED",
        "sample",
        sampleId,
        JSON.stringify({
          qcType: result.qcType,
          passFail: result.passFail,
          resultValue: result.resultValue,
        }),
      ],
    });

    return {
      id: Number(row.id),
      sampleId: row.sample_id,
      qcType: row.qc_type,
      method: row.method,
      resultValue: row.result_value,
      resultUnit: row.result_unit,
      passThreshold: row.pass_threshold,
      passFail: row.pass_fail,
      performedBy: row.performed_by,
      performedAt: row.performed_at,
      notes: row.notes,
      metadata: row.metadata,
    };
  });
}

export async function updateSample(
  id: string,
  input: {
    sampleName?: string;
    sampleTypeId?: number;
    organism?: string;
    collectionDate?: string;
    collectionSite?: string;
    volumeUl?: number;
    concentrationNgUl?: number;
    massNg?: number;
    a260_280?: number;
    a260_230?: number;
    rinScore?: number;
    storageLocationId?: string;
    storageCondition?: string;
    metadata?: Record<string, unknown>;
  },
  userId: string,
): Promise<Sample> {
  // deno-lint-ignore no-explicit-any
  const existing = await queryOne<any>`
    SELECT * FROM samples WHERE id = ${id} AND deleted_at IS NULL
  `;
  if (!existing) throw new NotFoundError("Sample", id);

  const fields: string[] = ["updated_by = $1", "updated_at = now()"];
  const args: unknown[] = [userId];
  let idx = 2;

  if (input.sampleName !== undefined) {
    fields.push(`sample_name = $${idx++}`);
    args.push(input.sampleName || null);
  }
  if (input.sampleTypeId !== undefined) {
    fields.push(`sample_type_id = $${idx++}`);
    args.push(input.sampleTypeId);
  }
  if (input.organism !== undefined) {
    fields.push(`organism = $${idx++}`);
    args.push(input.organism || null);
  }
  if (input.collectionDate !== undefined) {
    fields.push(`collection_date = $${idx++}`);
    args.push(input.collectionDate || null);
  }
  if (input.collectionSite !== undefined) {
    fields.push(`collection_site = $${idx++}`);
    args.push(input.collectionSite || null);
  }
  if (input.volumeUl !== undefined) {
    fields.push(`volume_ul = $${idx++}`);
    args.push(input.volumeUl);
  }
  if (input.concentrationNgUl !== undefined) {
    fields.push(`concentration_ng_ul = $${idx++}`);
    args.push(input.concentrationNgUl);
  }
  if (input.massNg !== undefined) {
    fields.push(`mass_ng = $${idx++}`);
    args.push(input.massNg);
  }
  if (input.a260_280 !== undefined) {
    fields.push(`a260_280 = $${idx++}`);
    args.push(input.a260_280);
  }
  if (input.a260_230 !== undefined) {
    fields.push(`a260_230 = $${idx++}`);
    args.push(input.a260_230);
  }
  if (input.rinScore !== undefined) {
    fields.push(`rin_score = $${idx++}`);
    args.push(input.rinScore);
  }
  if (input.storageLocationId !== undefined) {
    fields.push(`storage_location_id = $${idx++}`);
    args.push(input.storageLocationId || null);
  }
  if (input.storageCondition !== undefined) {
    fields.push(`storage_condition = $${idx++}`);
    args.push(input.storageCondition || null);
  }
  if (input.metadata !== undefined) {
    fields.push(`metadata = $${idx++}`);
    args.push(JSON.stringify(input.metadata));
  }

  args.push(id);
  // deno-lint-ignore no-explicit-any
  const row = await queryOne<any>(
    `UPDATE samples SET ${fields.join(", ")} WHERE id = $${idx} RETURNING *`,
    ...args,
  );

  await logAudit({
    userId,
    action: "UPDATE",
    entityType: "sample",
    entityId: id,
    changes: input,
  });

  return rowToSample(row!);
}

export async function findByBarcode(barcode: string): Promise<Sample | null> {
  // deno-lint-ignore no-explicit-any
  const row = await queryOne<any>`
    SELECT * FROM samples WHERE barcode = ${barcode} AND deleted_at IS NULL
  `;
  return row ? rowToSample(row) : null;
}
