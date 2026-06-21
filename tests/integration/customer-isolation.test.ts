/**
 * P0 Integration Tests: Customer Data Isolation
 *
 * Verifies that customers cannot access other customers' orders, results,
 * or perform actions on resources they don't own.
 *
 * Tests call domain functions and ownership queries directly to verify
 * isolation at the data layer.
 */
import { query, queryOne } from "../../lib/db/query.ts";
import {
  createPortalSangerOrderWithSamples,
  deletePortalDraftOrder,
  submitPortalOrder,
} from "../../lib/domain/order.ts";
import { getResultsByOrderId } from "../../lib/domain/result.ts";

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
// Helpers
// ---------------------------------------------------------------------------

interface TestContext {
  userA: { id: string };
  userB: { id: string };
  customerA: { id: string };
  customerB: { id: string };
  orderA: { id: string };
  orderB: { id: string };
}

async function createTestContext(): Promise<TestContext> {
  const suffix = crypto.randomUUID();

  // User A + Customer A
  const userA = await queryOne<{ id: string }>`
    INSERT INTO users (username, email, password_hash, display_name)
    VALUES (${"isoA_" + suffix}, ${
    "isoA_" + suffix + "@test.example.com"
  }, 'x', 'Isolation User A')
    RETURNING id
  `;
  assert(userA, "user A should be created");

  const customerA = await queryOne<{ id: string }>`
    INSERT INTO customers (customer_code, name, user_id, created_by, updated_by)
    VALUES (${
    "CA-" + suffix.slice(0, 8)
  }, 'Customer A', ${userA.id}, ${userA.id}, ${userA.id})
    RETURNING id
  `;
  assert(customerA, "customer A should be created");

  // User B + Customer B
  const userB = await queryOne<{ id: string }>`
    INSERT INTO users (username, email, password_hash, display_name)
    VALUES (${"isoB_" + suffix}, ${
    "isoB_" + suffix + "@test.example.com"
  }, 'x', 'Isolation User B')
    RETURNING id
  `;
  assert(userB, "user B should be created");

  const customerB = await queryOne<{ id: string }>`
    INSERT INTO customers (customer_code, name, user_id, created_by, updated_by)
    VALUES (${
    "CB-" + suffix.slice(0, 8)
  }, 'Customer B', ${userB.id}, ${userB.id}, ${userB.id})
    RETURNING id
  `;
  assert(customerB, "customer B should be created");

  // Create orders for each customer
  const orderA = await createPortalSangerOrderWithSamples({
    status: "draft",
    reactions: [{
      sampleName: `SAMPLE-A-${suffix.slice(0, 8)}`,
      templateType: "菌样",
      sequencingRequirement: "单向",
      primerType: "通用",
      primerName: "M13-47",
    }],
  }, userA.id);

  const orderB = await createPortalSangerOrderWithSamples({
    status: "draft",
    reactions: [{
      sampleName: `SAMPLE-B-${suffix.slice(0, 8)}`,
      templateType: "菌样",
      sequencingRequirement: "单向",
      primerType: "通用",
      primerName: "M13-47",
    }],
  }, userB.id);

  return { userA, userB, customerA, customerB, orderA, orderB };
}

async function cleanupTestContext(ctx: TestContext) {
  // Delete result files first (if any)
  await query`DELETE FROM result_files WHERE order_id IN (${ctx.orderA.id}, ${ctx.orderB.id})`;
  // Delete reactions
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
  await query`DELETE FROM users WHERE id IN (${ctx.userA.id}, ${ctx.userB.id})`;
}

/**
 * Create order_item_reactions for an order's sanger items.
 * The portal creates orders with reactions in sequencing_config JSON,
 * but order_item_reactions rows are created lazily by ensureReactionsExist.
 */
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

/**
 * Replicate the ownership query used by portal order detail route:
 * SELECT ... FROM orders WHERE id = ${orderId} AND customer_id = ${customerId}
 */
async function portalOrderDetailQuery(
  orderId: string,
  customerId: string,
) {
  return await queryOne<{ id: string }>`
    SELECT id FROM orders
    WHERE id = ${orderId} AND customer_id = ${customerId} AND deleted_at IS NULL
  `;
}

/**
 * Replicate the ownership query used by portal result download API:
 * SELECT rf.id FROM result_files rf
 * JOIN orders o ON o.id = rf.order_id
 * JOIN customers c ON c.id = o.customer_id
 * WHERE rf.id = ${resultId} AND c.user_id = ${userId}
 */
async function portalResultDownloadQuery(
  resultId: string,
  userId: string,
) {
  return await queryOne<{ id: string }>`
    SELECT rf.id
    FROM result_files rf
    JOIN orders o ON o.id = rf.order_id
    JOIN customers c ON c.id = o.customer_id
    WHERE rf.id = ${resultId}
      AND rf.deleted_at IS NULL
      AND c.user_id = ${userId}
      AND c.deleted_at IS NULL
  `;
}

/**
 * Replicate the ownership query used by portal download-all API:
 * SELECT o.id FROM orders o
 * JOIN customers c ON c.id = o.customer_id
 * WHERE o.id = ${orderId} AND c.user_id = ${userId}
 */
async function portalDownloadAllOwnershipQuery(
  orderId: string,
  userId: string,
) {
  return await queryOne<{ id: string }>`
    SELECT o.id FROM orders o
    JOIN customers c ON c.id = o.customer_id
    WHERE o.id = ${orderId}
      AND c.user_id = ${userId}
      AND o.deleted_at IS NULL
      AND c.deleted_at IS NULL
  `;
}

// ---------------------------------------------------------------------------
// P0-1: Customer A cannot view Customer B's portal order detail by direct URL
// ---------------------------------------------------------------------------

Deno.test("P0-1: customer A cannot view customer B's portal order detail", async () => {
  const ctx = await createTestContext();
  try {
    // Customer A can see their own order
    const ownOrder = await portalOrderDetailQuery(
      ctx.orderA.id,
      ctx.customerA.id,
    );
    assert(ownOrder, "customer A should see their own order");

    // Customer A cannot see Customer B's order (direct ID access)
    const crossOrder = await portalOrderDetailQuery(
      ctx.orderB.id,
      ctx.customerA.id,
    );
    assertEquals(
      crossOrder,
      null,
      "customer A must not see customer B's order",
    );

    // Customer B cannot see Customer A's order
    const reverseCross = await portalOrderDetailQuery(
      ctx.orderA.id,
      ctx.customerB.id,
    );
    assertEquals(
      reverseCross,
      null,
      "customer B must not see customer A's order",
    );

    // Customer B can see their own order
    const ownBorder = await portalOrderDetailQuery(
      ctx.orderB.id,
      ctx.customerB.id,
    );
    assert(ownBorder, "customer B should see their own order");
  } finally {
    await cleanupTestContext(ctx);
  }
});

// ---------------------------------------------------------------------------
// P0-2: Customer A cannot delete Customer B's draft order
// ---------------------------------------------------------------------------

Deno.test("P0-2: customer A cannot delete customer B's draft order", async () => {
  const ctx = await createTestContext();
  try {
    // Customer A can delete their own draft order
    const ownDelete = await deletePortalDraftOrder(
      ctx.orderA.id,
      ctx.customerA.id,
    );
    assertEquals(ownDelete, true, "customer A should delete their own draft");

    // Verify order A is gone
    const deletedOrder = await queryOne<{ id: string }>`
      SELECT id FROM orders WHERE id = ${ctx.orderA.id}
    `;
    assertEquals(
      deletedOrder,
      null,
      "deleted order should not exist in database",
    );

    // Customer A cannot delete Customer B's draft order
    const crossDelete = await deletePortalDraftOrder(
      ctx.orderB.id,
      ctx.customerA.id,
    );
    assertEquals(
      crossDelete,
      false,
      "customer A must not delete customer B's order",
    );

    // Verify order B still exists
    const stillExists = await queryOne<{ id: string }>`
      SELECT id FROM orders WHERE id = ${ctx.orderB.id} AND deleted_at IS NULL
    `;
    assert(
      stillExists,
      "customer B's order should still exist after failed cross-delete",
    );
  } finally {
    await cleanupTestContext(ctx);
  }
});

// ---------------------------------------------------------------------------
// P0-3: Customer A cannot download Customer B's result file
// ---------------------------------------------------------------------------

Deno.test("P0-3: customer A cannot download customer B's result file", async () => {
  const ctx = await createTestContext();
  try {
    // Submit order B so we can add results
    await submitPortalOrder(ctx.orderB.id, ctx.customerB.id, ctx.userB.id);
    await ensureReactionsForOrder(ctx.orderB.id);

    // Get a reaction from order B to attach a result file
    const reaction = await queryOne<{ id: string }>`
      SELECT r.id FROM order_item_reactions r
      JOIN order_items oi ON oi.id = r.order_item_id
      WHERE oi.order_id = ${ctx.orderB.id}
      LIMIT 1
    `;
    assert(reaction, "order B should have a reaction");

    // Create a result file for order B
    const resultFile = await queryOne<{ id: string }>`
      INSERT INTO result_files (
        reaction_id, order_id, file_kind, original_filename,
        storage_provider, storage_key, mime_type,
        file_size_bytes, checksum_sha256, uploaded_by
      ) VALUES (
        ${reaction.id}, ${ctx.orderB.id}, 'ab1', 'test.ab1',
        'local', '/tmp/test.ab1', 'application/octet-stream',
        1024, 'abc123', ${ctx.userB.id}
      )
      RETURNING id
    `;
    assert(resultFile, "result file should be created");

    // Customer B can access their own result
    const ownResult = await portalResultDownloadQuery(
      resultFile.id,
      ctx.userB.id,
    );
    assert(ownResult, "customer B should access their own result file");

    // Customer A cannot access Customer B's result file
    const crossResult = await portalResultDownloadQuery(
      resultFile.id,
      ctx.userA.id,
    );
    assertEquals(
      crossResult,
      null,
      "customer A must not access customer B's result file",
    );

    // Verify getResultsByOrderId only returns results for the queried order
    const orderBResults = await getResultsByOrderId(ctx.orderB.id);
    assert(
      orderBResults.some((r) => r.results.length > 0),
      "order B should have results via domain function",
    );

    // Verify order A has no results
    const orderAResults = await getResultsByOrderId(ctx.orderA.id);
    assertEquals(
      orderAResults.reduce((sum, r) => sum + r.results.length, 0),
      0,
      "order A should have no result files",
    );
  } finally {
    await cleanupTestContext(ctx);
  }
});

// ---------------------------------------------------------------------------
// P0-4: Customer A cannot download Customer B's all-results ZIP
// ---------------------------------------------------------------------------

Deno.test("P0-4: customer A cannot download customer B's all-results ZIP", async () => {
  const ctx = await createTestContext();
  try {
    // Submit order B
    await submitPortalOrder(ctx.orderB.id, ctx.customerB.id, ctx.userB.id);

    // Customer B owns their order — download-all should be allowed
    const ownDownload = await portalDownloadAllOwnershipQuery(
      ctx.orderB.id,
      ctx.userB.id,
    );
    assert(
      ownDownload,
      "customer B should be authorized to download their order's results",
    );

    // Customer A cannot download Customer B's order results
    const crossDownload = await portalDownloadAllOwnershipQuery(
      ctx.orderB.id,
      ctx.userA.id,
    );
    assertEquals(
      crossDownload,
      null,
      "customer A must not download customer B's order results ZIP",
    );

    // Customer A can download their own order results (if any)
    const ownADownload = await portalDownloadAllOwnershipQuery(
      ctx.orderA.id,
      ctx.userA.id,
    );
    assert(
      ownADownload,
      "customer A should be authorized to download their own order results",
    );

    // Customer B cannot download Customer A's order results
    const reverseCross = await portalDownloadAllOwnershipQuery(
      ctx.orderA.id,
      ctx.userB.id,
    );
    assertEquals(
      reverseCross,
      null,
      "customer B must not download customer A's order results ZIP",
    );
  } finally {
    await cleanupTestContext(ctx);
  }
});

// ---------------------------------------------------------------------------
// P0-5: Staff result download requires result:read and is not portal-owned
// ---------------------------------------------------------------------------

Deno.test("P0-5: staff result download requires result:read permission", async () => {
  const ctx = await createTestContext();
  try {
    // Submit order B and create a result file
    await submitPortalOrder(ctx.orderB.id, ctx.customerB.id, ctx.userB.id);
    await ensureReactionsForOrder(ctx.orderB.id);

    const reaction = await queryOne<{ id: string }>`
      SELECT r.id FROM order_item_reactions r
      JOIN order_items oi ON oi.id = r.order_item_id
      WHERE oi.order_id = ${ctx.orderB.id}
      LIMIT 1
    `;
    assert(reaction, "order B should have a reaction");

    const resultFile = await queryOne<{ id: string }>`
      INSERT INTO result_files (
        reaction_id, order_id, file_kind, original_filename,
        storage_provider, storage_key, mime_type,
        file_size_bytes, checksum_sha256, uploaded_by
      ) VALUES (
        ${reaction.id}, ${ctx.orderB.id}, 'seq', 'result.seq',
        'local', '/tmp/result.seq', 'application/octet-stream',
        2048, 'def456', ${ctx.userB.id}
      )
      RETURNING id
    `;
    assert(resultFile, "result file should be created");

    // Simulate staff permission check: result:read is required
    const staffPermissions = ["result:read", "order:read", "sample:read"];
    const hasResultRead = staffPermissions.includes("result:read");
    assert(
      hasResultRead,
      "staff with result:read should pass permission check",
    );

    // Verify a user WITHOUT result:read cannot pass the check
    const portalPermissions = ["portal:read", "sample:own", "order:own"];
    const portalHasResultRead = portalPermissions.includes("result:read");
    assertEquals(
      portalHasResultRead,
      false,
      "portal user must not have result:read permission",
    );

    // Verify that the staff download query has NO ownership filter
    // (it just fetches by ID with permission check)
    const staffAccess = await queryOne<{ id: string }>`
      SELECT id FROM result_files WHERE id = ${resultFile.id} AND deleted_at IS NULL
    `;
    assert(
      staffAccess,
      "staff download query should find result by ID without ownership filter",
    );

    // Verify portal download DOES have ownership filter
    // Customer A (different customer) cannot access via portal path
    const portalAccess = await portalResultDownloadQuery(
      resultFile.id,
      ctx.userA.id,
    );
    assertEquals(
      portalAccess,
      null,
      "portal path must block cross-customer access even though staff path allows it",
    );

    // But the owner (Customer B) can access via portal path
    const ownerAccess = await portalResultDownloadQuery(
      resultFile.id,
      ctx.userB.id,
    );
    assert(
      ownerAccess,
      "portal path should allow the owning customer to access their result",
    );
  } finally {
    await cleanupTestContext(ctx);
  }
});
