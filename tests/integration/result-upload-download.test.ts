/**
 * Integration tests: Result upload and download flow.
 *
 * Covers:
 * - Staff upload via uploadResultFile()
 * - Download info retrieval via getResultDownloadInfo()
 * - Portal ownership verification (own-result download)
 * - Portal cross-customer denial
 * - Soft-deleted result exclusion
 * - Result listing by order
 */
import { query, queryOne } from "../../lib/db/query.ts";
import { createPortalSangerOrderWithSamples } from "../../lib/domain/order.ts";
import {
  getResultDownloadInfo,
  getResultsByOrderId,
  softDeleteResultFile,
  uploadResultFile,
} from "../../lib/domain/result.ts";
import { NotFoundError } from "../../lib/errors.ts";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function assertEquals<T>(actual: T, expected: T, message: string) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      `${message}: expected ${JSON.stringify(expected)}, got ${
        JSON.stringify(actual)
      }`,
    );
  }
}

// ---------------------------------------------------------------------------
// Test context
// ---------------------------------------------------------------------------

interface TestContext {
  staffUser: { id: string };
  userA: { id: string };
  userB: { id: string };
  customerA: { id: string };
  customerB: { id: string };
  orderA: { id: string };
  orderB: { id: string };
  reactionAId: string;
  reactionBId: string;
}

async function createTestContext(): Promise<TestContext> {
  const suffix = crypto.randomUUID().slice(0, 8);

  // Staff user
  const staffUser = await queryOne<{ id: string }>`
    INSERT INTO users (username, email, password_hash, display_name)
    VALUES (${`staff_${suffix}`}, ${`staff_${suffix}@test.example.com`}, 'x', 'Staff Uploader')
    RETURNING id
  `;
  assert(staffUser, "staff user should be created");

  // User A + Customer A
  const userA = await queryOne<{ id: string }>`
    INSERT INTO users (username, email, password_hash, display_name)
    VALUES (${`rUA_${suffix}`}, ${`rUA_${suffix}@test.example.com`}, 'x', 'Result User A')
    RETURNING id
  `;
  assert(userA, "user A should be created");

  const customerA = await queryOne<{ id: string }>`
    INSERT INTO customers (customer_code, name, user_id, created_by, updated_by)
    VALUES (${`RA-${suffix}`}, 'Result Customer A', ${userA.id}, ${userA.id}, ${userA.id})
    RETURNING id
  `;
  assert(customerA, "customer A should be created");

  // User B + Customer B
  const userB = await queryOne<{ id: string }>`
    INSERT INTO users (username, email, password_hash, display_name)
    VALUES (${`rUB_${suffix}`}, ${`rUB_${suffix}@test.example.com`}, 'x', 'Result User B')
    RETURNING id
  `;
  assert(userB, "user B should be created");

  const customerB = await queryOne<{ id: string }>`
    INSERT INTO customers (customer_code, name, user_id, created_by, updated_by)
    VALUES (${`RB-${suffix}`}, 'Result Customer B', ${userB.id}, ${userB.id}, ${userB.id})
    RETURNING id
  `;
  assert(customerB, "customer B should be created");

  // Create portal Sanger orders (as drafts, then submit)
  const orderA = await createPortalSangerOrderWithSamples({
    status: "draft",
    reactions: [{
      sampleName: `SAMP-A-${suffix}`,
      templateType: "菌样",
      sequencingRequirement: "单向",
      primerType: "通用",
      primerName: "M13-47",
    }],
  }, userA.id);

  const orderB = await createPortalSangerOrderWithSamples({
    status: "draft",
    reactions: [{
      sampleName: `SAMP-B-${suffix}`,
      templateType: "菌样",
      sequencingRequirement: "单向",
      primerType: "通用",
      primerName: "M13-47",
    }],
  }, userB.id);

  // Ensure order_item_reactions rows exist
  await ensureReactionsForOrder(orderA.id);
  await ensureReactionsForOrder(orderB.id);

  // Get reaction IDs
  const reactionA = await queryOne<{ id: string }>`
    SELECT r.id FROM order_item_reactions r
    JOIN order_items oi ON oi.id = r.order_item_id
    WHERE oi.order_id = ${orderA.id}
    ORDER BY r.reaction_index LIMIT 1
  `;
  assert(reactionA, "reaction A should exist");

  const reactionB = await queryOne<{ id: string }>`
    SELECT r.id FROM order_item_reactions r
    JOIN order_items oi ON oi.id = r.order_item_id
    WHERE oi.order_id = ${orderB.id}
    ORDER BY r.reaction_index LIMIT 1
  `;
  assert(reactionB, "reaction B should exist");

  return {
    staffUser,
    userA,
    userB,
    customerA,
    customerB,
    orderA,
    orderB,
    reactionAId: reactionA.id,
    reactionBId: reactionB.id,
  };
}

async function ensureReactionsForOrder(orderId: string): Promise<void> {
  const items = await query<{
    id: string;
    sequencing_config: {
      reactions?: { sampleName: string; primerName: string }[];
    };
  }>`
    SELECT id, sequencing_config FROM order_items
    WHERE order_id = ${orderId} AND service_type = 'sanger'
  `;
  for (const item of items) {
    const reactions = item.sequencing_config?.reactions ?? [];
    for (let i = 0; i < reactions.length; i++) {
      const r = reactions[i];
      await query`
        INSERT INTO order_item_reactions (
          order_item_id, reaction_index, sample_name, primer_name
        ) VALUES (
          ${item.id}, ${i}, ${String(r.sampleName ?? "")}, ${
        String(r.primerName ?? "")
      }
        )
        ON CONFLICT (order_item_id, reaction_index) DO NOTHING
      `;
    }
  }
}

async function cleanupTestContext(ctx: TestContext) {
  // Delete audit_log for result_files first (FK on user_id)
  await query`DELETE FROM audit_log WHERE entity_type = 'result_file' AND entity_id IN (
    SELECT id::text FROM result_files WHERE order_id IN (${ctx.orderA.id}, ${ctx.orderB.id})
  )`;
  await query`DELETE FROM result_files WHERE order_id IN (${ctx.orderA.id}, ${ctx.orderB.id})`;
  await query`DELETE FROM order_item_reactions WHERE order_item_id IN (
    SELECT id FROM order_items WHERE order_id IN (${ctx.orderA.id}, ${ctx.orderB.id})
  )`;
  await query`DELETE FROM audit_log WHERE entity_id IN (
    SELECT id::text FROM samples WHERE order_id IN (${ctx.orderA.id}, ${ctx.orderB.id})
    UNION ALL SELECT ${ctx.orderA.id} UNION ALL SELECT ${ctx.orderB.id}
  )`;
  await query`DELETE FROM samples WHERE order_id IN (${ctx.orderA.id}, ${ctx.orderB.id})`;
  await query`DELETE FROM order_items WHERE order_id IN (${ctx.orderA.id}, ${ctx.orderB.id})`;
  await query`DELETE FROM orders WHERE id IN (${ctx.orderA.id}, ${ctx.orderB.id})`;
  await query`DELETE FROM customers WHERE id IN (${ctx.customerA.id}, ${ctx.customerB.id})`;
  // Delete any remaining audit_log entries referencing these users (FK on user_id)
  await query`DELETE FROM audit_log WHERE user_id IN (${ctx.staffUser.id}, ${ctx.userA.id}, ${ctx.userB.id})`;
  await query`DELETE FROM users WHERE id IN (${ctx.staffUser.id}, ${ctx.userA.id}, ${ctx.userB.id})`;
}

function makeUploadStream(content: string): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(content);
  return new ReadableStream({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

Deno.test("uploadResultFile stores file and returns metadata", async () => {
  const ctx = await createTestContext();
  try {
    const content = "ATCGATCG";
    const checksum = "sha256-placeholder"; // not validated by domain layer
    const result = await uploadResultFile({
      reactionId: ctx.reactionAId,
      orderId: ctx.orderA.id,
      fileKind: "ab1",
      data: makeUploadStream(content),
      originalFilename: "sample-A.ab1",
      mimeType: "application/octet-stream",
      fileSizeBytes: content.length,
      checksumSha256: checksum,
      userId: ctx.staffUser.id,
      notes: "test upload",
    });

    assert(result.id, "result should have an id");
    assertEquals(result.fileKind, "ab1", "file kind should match");
    assertEquals(
      result.originalFilename,
      "sample-A.ab1",
      "filename should match",
    );
    assertEquals(result.orderId, ctx.orderA.id, "order id should match");
    assertEquals(
      result.reactionId,
      ctx.reactionAId,
      "reaction id should match",
    );
    assertEquals(
      result.uploadedBy,
      ctx.staffUser.id,
      "uploadedBy should match",
    );
    assertEquals(result.notes, "test upload", "notes should match");

    // Verify in DB
    const dbRow = await queryOne<{ id: string; file_kind: string }>`
      SELECT id, file_kind FROM result_files WHERE id = ${result.id}
    `;
    assert(dbRow, "result should exist in DB");
    assertEquals(dbRow.file_kind, "ab1", "DB file_kind should match");
  } finally {
    await cleanupTestContext(ctx);
  }
});

Deno.test("uploadResultFile rejects invalid file kind", async () => {
  const ctx = await createTestContext();
  try {
    let threw = false;
    try {
      await uploadResultFile({
        reactionId: ctx.reactionAId,
        orderId: ctx.orderA.id,
        fileKind: "invalid_kind",
        data: makeUploadStream("data"),
        originalFilename: "test.xyz",
        mimeType: "application/octet-stream",
        fileSizeBytes: 4,
        checksumSha256: "abc",
        userId: ctx.staffUser.id,
      });
    } catch (error) {
      threw = true;
      assert(
        error instanceof Error && error.message.includes("Invalid file kind"),
        "should throw ValidationError for invalid file kind",
      );
    }
    assert(threw, "should throw for invalid file kind");
  } finally {
    await cleanupTestContext(ctx);
  }
});

Deno.test("uploadResultFile rejects reaction not belonging to order", async () => {
  const ctx = await createTestContext();
  try {
    let threw = false;
    try {
      await uploadResultFile({
        reactionId: ctx.reactionAId, // belongs to orderA
        orderId: ctx.orderB.id, // but we say orderB
        fileKind: "ab1",
        data: makeUploadStream("data"),
        originalFilename: "test.ab1",
        mimeType: "application/octet-stream",
        fileSizeBytes: 4,
        checksumSha256: "abc",
        userId: ctx.staffUser.id,
      });
    } catch (error) {
      threw = true;
      assert(
        error instanceof Error && error.message.includes("Reaction"),
        "should throw for mismatched reaction/order",
      );
    }
    assert(threw, "should throw for mismatched reaction/order");
  } finally {
    await cleanupTestContext(ctx);
  }
});

Deno.test("getResultDownloadInfo returns storage metadata for existing result", async () => {
  const ctx = await createTestContext();
  try {
    const uploaded = await uploadResultFile({
      reactionId: ctx.reactionAId,
      orderId: ctx.orderA.id,
      fileKind: "seq",
      data: makeUploadStream("ACGT"),
      originalFilename: "result.seq",
      mimeType: "application/octet-stream",
      fileSizeBytes: 4,
      checksumSha256: "abc",
      userId: ctx.staffUser.id,
    });

    const info = await getResultDownloadInfo(uploaded.id);
    assertEquals(
      info.originalFilename,
      "result.seq",
      "download info filename should match",
    );
    assert(info.storageKey, "storageKey should be set");
    assert(info.storageProvider, "storageProvider should be set");
  } finally {
    await cleanupTestContext(ctx);
  }
});

Deno.test("getResultDownloadInfo throws NotFoundError for deleted result", async () => {
  const ctx = await createTestContext();
  try {
    const uploaded = await uploadResultFile({
      reactionId: ctx.reactionAId,
      orderId: ctx.orderA.id,
      fileKind: "ab1",
      data: makeUploadStream("data"),
      originalFilename: "deleted.ab1",
      mimeType: "application/octet-stream",
      fileSizeBytes: 4,
      checksumSha256: "abc",
      userId: ctx.staffUser.id,
    });

    await softDeleteResultFile(uploaded.id, ctx.staffUser.id);

    let threw = false;
    try {
      await getResultDownloadInfo(uploaded.id);
    } catch (error) {
      threw = true;
      assert(error instanceof NotFoundError, "should throw NotFoundError");
    }
    assert(threw, "should throw for soft-deleted result");
  } finally {
    await cleanupTestContext(ctx);
  }
});

Deno.test("portal ownership query allows own-result access", async () => {
  const ctx = await createTestContext();
  try {
    const uploaded = await uploadResultFile({
      reactionId: ctx.reactionAId,
      orderId: ctx.orderA.id,
      fileKind: "ab1",
      data: makeUploadStream("data"),
      originalFilename: "own.ab1",
      mimeType: "application/octet-stream",
      fileSizeBytes: 4,
      checksumSha256: "abc",
      userId: ctx.staffUser.id,
    });

    // Portal ownership check: result_files -> orders -> customers WHERE c.user_id = owner
    const ownership = await queryOne<{ id: string }>`
      SELECT rf.id
      FROM result_files rf
      JOIN orders o ON o.id = rf.order_id
      JOIN customers c ON c.id = o.customer_id
      WHERE rf.id = ${uploaded.id}
        AND rf.deleted_at IS NULL
        AND c.user_id = ${ctx.userA.id}
        AND c.deleted_at IS NULL
    `;
    assert(ownership, "owner should be able to access their result");
  } finally {
    await cleanupTestContext(ctx);
  }
});

Deno.test("portal ownership query denies cross-customer result access", async () => {
  const ctx = await createTestContext();
  try {
    const uploaded = await uploadResultFile({
      reactionId: ctx.reactionAId,
      orderId: ctx.orderA.id,
      fileKind: "ab1",
      data: makeUploadStream("data"),
      originalFilename: "cross.ab1",
      mimeType: "application/octet-stream",
      fileSizeBytes: 4,
      checksumSha256: "abc",
      userId: ctx.staffUser.id,
    });

    // User B tries to access User A's result
    const ownership = await queryOne<{ id: string }>`
      SELECT rf.id
      FROM result_files rf
      JOIN orders o ON o.id = rf.order_id
      JOIN customers c ON c.id = o.customer_id
      WHERE rf.id = ${uploaded.id}
        AND rf.deleted_at IS NULL
        AND c.user_id = ${ctx.userB.id}
        AND c.deleted_at IS NULL
    `;
    assertEquals(
      ownership,
      null,
      "cross-customer access should be denied",
    );
  } finally {
    await cleanupTestContext(ctx);
  }
});

Deno.test("portal ownership query excludes soft-deleted results", async () => {
  const ctx = await createTestContext();
  try {
    const uploaded = await uploadResultFile({
      reactionId: ctx.reactionAId,
      orderId: ctx.orderA.id,
      fileKind: "ab1",
      data: makeUploadStream("data"),
      originalFilename: "soft-deleted.ab1",
      mimeType: "application/octet-stream",
      fileSizeBytes: 4,
      checksumSha256: "abc",
      userId: ctx.staffUser.id,
    });

    // Owner can access before delete
    const beforeDelete = await queryOne<{ id: string }>`
      SELECT rf.id
      FROM result_files rf
      JOIN orders o ON o.id = rf.order_id
      JOIN customers c ON c.id = o.customer_id
      WHERE rf.id = ${uploaded.id}
        AND rf.deleted_at IS NULL
        AND c.user_id = ${ctx.userA.id}
        AND c.deleted_at IS NULL
    `;
    assert(beforeDelete, "owner should access before soft-delete");

    // Soft delete
    await softDeleteResultFile(uploaded.id, ctx.staffUser.id);

    // Owner cannot access after delete
    const afterDelete = await queryOne<{ id: string }>`
      SELECT rf.id
      FROM result_files rf
      JOIN orders o ON o.id = rf.order_id
      JOIN customers c ON c.id = o.customer_id
      WHERE rf.id = ${uploaded.id}
        AND rf.deleted_at IS NULL
        AND c.user_id = ${ctx.userA.id}
        AND c.deleted_at IS NULL
    `;
    assertEquals(
      afterDelete,
      null,
      "soft-deleted result should not be accessible",
    );
  } finally {
    await cleanupTestContext(ctx);
  }
});

Deno.test("getResultsByOrderId lists non-deleted results for order", async () => {
  const ctx = await createTestContext();
  try {
    // Upload two results for order A
    const r1 = await uploadResultFile({
      reactionId: ctx.reactionAId,
      orderId: ctx.orderA.id,
      fileKind: "ab1",
      data: makeUploadStream("data1"),
      originalFilename: "first.ab1",
      mimeType: "application/octet-stream",
      fileSizeBytes: 5,
      checksumSha256: "abc1",
      userId: ctx.staffUser.id,
    });

    const r2 = await uploadResultFile({
      reactionId: ctx.reactionAId,
      orderId: ctx.orderA.id,
      fileKind: "seq",
      data: makeUploadStream("data2"),
      originalFilename: "second.seq",
      mimeType: "application/octet-stream",
      fileSizeBytes: 5,
      checksumSha256: "abc2",
      userId: ctx.staffUser.id,
    });

    // Both should appear
    const reactions = await getResultsByOrderId(ctx.orderA.id);
    const allResults = reactions.flatMap((r) => r.results);
    assert(allResults.length >= 2, "should have at least 2 results");

    // Soft-delete one
    await softDeleteResultFile(r1.id, ctx.staffUser.id);

    // Only non-deleted should appear
    const afterDelete = await getResultsByOrderId(ctx.orderA.id);
    const remainingResults = afterDelete.flatMap((r) => r.results);
    const deletedFound = remainingResults.find((r) => r.id === r1.id);
    assertEquals(deletedFound, undefined, "deleted result should not appear");

    const survivingFound = remainingResults.find((r) => r.id === r2.id);
    assert(survivingFound, "non-deleted result should still appear");
  } finally {
    await cleanupTestContext(ctx);
  }
});
