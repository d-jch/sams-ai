import { execute, query, queryOne } from "../db/query.ts";
import { NotFoundError, ValidationError } from "../errors.ts";
import { logAudit } from "../audit.ts";
import { buildStorageKey, getStorage } from "../storage/mod.ts";

// --- Types ---

export interface ReactionResult {
  id: string;
  reactionId: string;
  orderId: string;
  fileKind: string;
  originalFilename: string;
  storageProvider: string;
  storageBucket: string | null;
  storageKey: string;
  mimeType: string;
  fileSizeBytes: number;
  checksumSha256: string;
  uploadedBy: string;
  uploadedAt: string;
  deletedAt: string | null;
  deletedBy: string | null;
  notes: string | null;
  metadata: Record<string, unknown>;
}

export interface ReactionWithResults {
  id: string;
  orderItemId: string;
  reactionIndex: number;
  sampleName: string;
  primerName: string;
  templateType: string | null;
  sequencingRequirement: string | null;
  results: ReactionResult[];
}

// --- Mappers ---

// deno-lint-ignore no-explicit-any
function rowToReactionResult(row: any): ReactionResult {
  return {
    id: row.id,
    reactionId: row.reaction_id,
    orderId: row.order_id,
    fileKind: row.file_kind,
    originalFilename: row.original_filename,
    storageProvider: row.storage_provider,
    storageBucket: row.storage_bucket,
    storageKey: row.storage_key,
    mimeType: row.mime_type,
    fileSizeBytes: Number(row.file_size_bytes),
    checksumSha256: row.checksum_sha256,
    uploadedBy: row.uploaded_by,
    uploadedAt: row.uploaded_at,
    deletedAt: row.deleted_at,
    deletedBy: row.deleted_by,
    notes: row.notes,
    metadata: row.metadata ?? {},
  };
}

// --- Queries ---

export async function getReactionsByOrderItemId(
  orderItemId: string,
): Promise<ReactionWithResults[]> {
  // deno-lint-ignore no-explicit-any
  const reactions = await query<any>`
    SELECT id, order_item_id, reaction_index, sample_name, primer_name,
           template_type, sequencing_requirement
    FROM order_item_reactions
    WHERE order_item_id = ${orderItemId}
    ORDER BY reaction_index
  `;

  const result: ReactionWithResults[] = [];
  for (const r of reactions) {
    // deno-lint-ignore no-explicit-any
    const files = await query<any>`
      SELECT * FROM result_files
      WHERE reaction_id = ${r.id} AND deleted_at IS NULL
      ORDER BY uploaded_at
    `;
    result.push({
      id: r.id,
      orderItemId: r.order_item_id,
      reactionIndex: r.reaction_index,
      sampleName: r.sample_name,
      primerName: r.primer_name,
      templateType: r.template_type,
      sequencingRequirement: r.sequencing_requirement,
      results: files.map(rowToReactionResult),
    });
  }
  return result;
}

export async function getResultsByOrderId(
  orderId: string,
): Promise<ReactionWithResults[]> {
  // deno-lint-ignore no-explicit-any
  const reactions = await query<any>`
    SELECT r.id, r.order_item_id, r.reaction_index, r.sample_name, r.primer_name,
           r.template_type, r.sequencing_requirement
    FROM order_item_reactions r
    JOIN order_items oi ON oi.id = r.order_item_id
    WHERE oi.order_id = ${orderId}
    ORDER BY oi.line_number, r.reaction_index
  `;

  const result: ReactionWithResults[] = [];
  for (const r of reactions) {
    // deno-lint-ignore no-explicit-any
    const files = await query<any>`
      SELECT * FROM result_files
      WHERE reaction_id = ${r.id} AND deleted_at IS NULL
      ORDER BY uploaded_at
    `;
    result.push({
      id: r.id,
      orderItemId: r.order_item_id,
      reactionIndex: r.reaction_index,
      sampleName: r.sample_name,
      primerName: r.primer_name,
      templateType: r.template_type,
      sequencingRequirement: r.sequencing_requirement,
      results: files.map(rowToReactionResult),
    });
  }
  return result;
}

export async function getResultFileById(
  resultId: string,
): Promise<ReactionResult> {
  // deno-lint-ignore no-explicit-any
  const row = await queryOne<any>`
    SELECT * FROM result_files WHERE id = ${resultId} AND deleted_at IS NULL
  `;
  if (!row) throw new NotFoundError("Result file", resultId);
  return rowToReactionResult(row);
}

export async function getResultDownloadInfo(
  resultId: string,
): Promise<
  {
    storageProvider: string;
    storageBucket: string | null;
    storageKey: string;
    originalFilename: string;
    mimeType: string;
  }
> {
  // deno-lint-ignore no-explicit-any
  const row = await queryOne<any>`
    SELECT storage_provider, storage_bucket, storage_key, original_filename, mime_type
    FROM result_files
    WHERE id = ${resultId} AND deleted_at IS NULL
  `;
  if (!row) throw new NotFoundError("Result file", resultId);
  return {
    storageProvider: row.storage_provider,
    storageBucket: row.storage_bucket,
    storageKey: row.storage_key,
    originalFilename: row.original_filename,
    mimeType: row.mime_type,
  };
}

const ALLOWED_FILE_KINDS = new Set([
  "ab1",
  "seq",
  "fasta",
  "pdf",
  "txt",
  "zip",
  "qc_report",
]);

export async function uploadResultFile(params: {
  reactionId: string;
  orderId: string;
  fileKind: string;
  data: ReadableStream<Uint8Array>;
  originalFilename: string;
  mimeType: string;
  fileSizeBytes: number;
  checksumSha256: string;
  userId: string;
  notes?: string;
}): Promise<ReactionResult> {
  if (!ALLOWED_FILE_KINDS.has(params.fileKind)) {
    throw new ValidationError(`Invalid file kind: ${params.fileKind}`);
  }

  // Verify order exists and is not deleted
  const order = await queryOne<{ id: string }>`
    SELECT id FROM orders WHERE id = ${params.orderId} AND deleted_at IS NULL
  `;
  if (!order) {
    throw new NotFoundError("Order", params.orderId);
  }

  // Verify reaction exists and belongs to the order
  // deno-lint-ignore no-explicit-any
  const reaction = await queryOne<any>`
    SELECT r.id FROM order_item_reactions r
    JOIN order_items oi ON oi.id = r.order_item_id
    WHERE r.id = ${params.reactionId} AND oi.order_id = ${params.orderId}
  `;
  if (!reaction) {
    throw new ValidationError(
      "Reaction not found or does not belong to this order",
    );
  }

  // Generate ID first so we can use it in the storage key
  const idRow = await queryOne<{ id: string }>`
    SELECT gen_random_uuid() AS id
  `;
  const resultFileId = idRow!.id;

  const storage = getStorage();
  const storageProvider = Deno.env.get("STORAGE_DRIVER") ?? "local";
  const storageBucket = storageProvider === "s3"
    ? Deno.env.get("S3_BUCKET") ?? null
    : null;
  const storageKey = buildStorageKey(
    params.orderId,
    params.reactionId,
    resultFileId,
    params.fileKind,
  );

  await storage.upload(storageKey, params.data, params.mimeType);

  // deno-lint-ignore no-explicit-any
  const row = await queryOne<any>`
    INSERT INTO result_files (
      id, reaction_id, order_id, file_kind, original_filename,
      storage_provider, storage_bucket, storage_key,
      mime_type, file_size_bytes, checksum_sha256,
      uploaded_by, notes
    ) VALUES (
      ${resultFileId}, ${params.reactionId}, ${params.orderId},
      ${params.fileKind}, ${params.originalFilename},
      ${storageProvider}, ${storageBucket}, ${storageKey},
      ${params.mimeType}, ${params.fileSizeBytes}, ${params.checksumSha256},
      ${params.userId}, ${params.notes ?? null}
    )
    RETURNING *
  `;

  await logAudit({
    userId: params.userId,
    action: "UPLOAD_RESULT",
    entityType: "result_file",
    entityId: resultFileId,
    changes: {
      reactionId: params.reactionId,
      fileKind: params.fileKind,
      filename: params.originalFilename,
    },
  });

  return rowToReactionResult(row!);
}

export async function softDeleteResultFile(
  resultId: string,
  userId: string,
): Promise<void> {
  // deno-lint-ignore no-explicit-any
  const existing = await queryOne<any>`
    SELECT id FROM result_files WHERE id = ${resultId} AND deleted_at IS NULL
  `;
  if (!existing) throw new NotFoundError("Result file", resultId);

  await execute`
    UPDATE result_files
    SET deleted_at = now(), deleted_by = ${userId}
    WHERE id = ${resultId}
  `;

  await logAudit({
    userId,
    action: "DELETE_RESULT",
    entityType: "result_file",
    entityId: resultId,
  });
}

/**
 * Check if any non-deleted result files exist for a given order.
 * Used to block order-item edits after results have been uploaded.
 * Returns false if the result_files table does not exist yet (pre-migration).
 */
export async function hasResultsForOrder(orderId: string): Promise<boolean> {
  try {
    const row = await queryOne<{ exists: boolean }>`
      SELECT EXISTS(
        SELECT 1 FROM result_files
        WHERE order_id = ${orderId} AND deleted_at IS NULL
      ) AS exists
    `;
    return row?.exists ?? false;
  } catch (err) {
    // Table may not exist yet if migration hasn't been applied
    if (
      err instanceof Error && err.message.includes("relation") &&
      err.message.includes("does not exist")
    ) {
      return false;
    }
    throw err;
  }
}

/**
 * Ensure order_item_reactions rows exist for an order item's sequencing_config.
 * Idempotent: skips reactions that already have a row for (order_item_id, reaction_index).
 */
export async function ensureReactionsExist(
  orderItemId: string,
  sequencingConfig: { reactions?: Record<string, unknown>[] },
): Promise<void> {
  const reactions = sequencingConfig?.reactions;
  if (!reactions || reactions.length === 0) return;

  for (let i = 0; i < reactions.length; i++) {
    const r = reactions[i];
    await execute`
      INSERT INTO order_item_reactions (
        order_item_id, reaction_index, sample_name, primer_name,
        template_type, sequencing_requirement
      ) VALUES (
        ${orderItemId}, ${i},
        ${String(r.sampleName ?? "")},
        ${String(r.primerName ?? "")},
        ${r.templateType ? String(r.templateType) : null},
        ${r.sequencingRequirement ? String(r.sequencingRequirement) : null}
      )
      ON CONFLICT (order_item_id, reaction_index) DO NOTHING
    `;
  }
}
