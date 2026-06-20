/**
 * Integration tests for Sanger operational report (lib/domain/report.ts).
 *
 * Validates that listSangerOperationalReportRows() returns correct columns
 * for order, sample, reaction, and result-file data — matching the Sanger
 * MVP operational report schema.
 */
import { query, queryOne } from "../../lib/db/query.ts";
import { listSangerOperationalReportRows } from "../../lib/domain/report.ts";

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

interface TestFixtures {
  userId: string;
  customerId: string;
  customerCode: string;
  orderId: string;
  orderCode: string;
  orderItemId: string;
  reactionId: string;
  sampleId: string;
  sampleCode: string;
  sampleBarcode: string;
}

async function createFixtures(suffix: string): Promise<TestFixtures> {
  const user = await queryOne<{ id: string }>`
    INSERT INTO users (username, email, password_hash, display_name)
    VALUES (${`rpt_${suffix}`}, ${`rpt_${suffix}@test.example.com`}, 'x', 'Report User')
    RETURNING id
  `;
  assert(user, "user should be created");

  const customerCode = `RC-${suffix.slice(0, 8)}`;
  const customer = await queryOne<{ id: string }>`
    INSERT INTO customers (customer_code, name, user_id, created_by, updated_by)
    VALUES (${customerCode}, 'Report Customer', ${user.id}, ${user.id}, ${user.id})
    RETURNING id
  `;
  assert(customer, "customer should be created");

  const order = await queryOne<{ id: string; order_code: string }>`
    INSERT INTO orders (
      order_code, customer_id, status, order_date, created_by, updated_by
    )
    VALUES (
      ${`ORD-RPT-${suffix.slice(0, 8)}`}, ${customer.id}, 'in_progress',
      CURRENT_DATE, ${user.id}, ${user.id}
    )
    RETURNING id, order_code
  `;
  assert(order, "order should be created");

  const item = await queryOne<{ id: string }>`
    INSERT INTO order_items (order_id, line_number, service_type, service_name)
    VALUES (${order.id}, 1, 'sanger', 'Sanger Sequencing')
    RETURNING id
  `;
  assert(item, "order item should be created");

  const reaction = await queryOne<{ id: string }>`
    INSERT INTO order_item_reactions (order_item_id, reaction_index, sample_name, primer_name)
    VALUES (${item.id}, 0, 'SAMPLE-A', 'M13F')
    RETURNING id
  `;
  assert(reaction, "reaction should be created");

  const sampleCode = `SAM-${suffix.slice(0, 8)}`;
  const sampleBarcode = `BC-${suffix.slice(0, 8)}`;
  const sample = await queryOne<{ id: string }>`
    INSERT INTO samples (
      sample_code, barcode, barcode_type, sample_type_id,
      sample_name, status, order_id, order_item_id,
      customer_id, received_date, created_by, updated_by
    ) VALUES (
      ${sampleCode}, ${sampleBarcode}, '1d', 1,
      'SAMPLE-A', 'received', ${order.id}, ${item.id},
      ${customer.id}, '2026-06-15', ${user.id}, ${user.id}
    )
    RETURNING id
  `;
  assert(sample, "sample should be created");

  return {
    userId: user.id,
    customerId: customer.id,
    customerCode,
    orderId: order.id,
    orderCode: order.order_code,
    orderItemId: item.id,
    reactionId: reaction.id,
    sampleId: sample.id,
    sampleCode,
    sampleBarcode,
  };
}

async function cleanupFixtures(f: TestFixtures) {
  await query`DELETE FROM result_files WHERE order_id = ${f.orderId}`;
  await query`DELETE FROM samples WHERE order_id = ${f.orderId}`;
  await query`DELETE FROM order_item_reactions WHERE order_item_id = ${f.orderItemId}`;
  await query`DELETE FROM order_items WHERE order_id = ${f.orderId}`;
  await query`DELETE FROM orders WHERE id = ${f.orderId}`;
  await query`DELETE FROM customers WHERE id = ${f.customerId}`;
  await query`DELETE FROM users WHERE id = ${f.userId}`;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

Deno.test("sanger operational report returns correct columns for order with sample and no result files", async () => {
  const suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  const f = await createFixtures(suffix);

  try {
    const rows = await listSangerOperationalReportRows();
    const match = rows.find((r) => r.orderId === f.orderId);

    assert(match, `report should include order ${f.orderId}`);

    assertEquals(match.orderCode, f.orderCode, "orderCode matches");
    assertEquals(
      match.customerIdentifier,
      "Report Customer",
      "customer name used",
    );
    assertEquals(match.orderStatus, "in_progress", "order status");
    assertEquals(match.sampleCode, f.sampleCode, "sampleCode");
    assertEquals(match.sampleBarcode, f.sampleBarcode, "sampleBarcode");
    assert(match.sampleReceivedDate, "sampleReceivedDate should be set");
    assertEquals(match.reactionSampleName, "SAMPLE-A", "reaction sample name");
    assertEquals(match.primer, "M13F", "primer name");
    assertEquals(match.resultFileCount, 0, "no result files yet");
    assertEquals(match.latestResultUploadedAt, null, "no upload timestamp yet");
    assertEquals(match.completedDate, null, "order not completed yet");
  } finally {
    await cleanupFixtures(f);
  }
});

Deno.test("sanger operational report counts result files and returns latest upload timestamp", async () => {
  const suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  const f = await createFixtures(suffix);

  try {
    // Insert two result files with different upload times
    await query`
      INSERT INTO result_files (
        reaction_id, order_id, file_kind, original_filename,
        storage_provider, storage_key, mime_type, file_size_bytes,
        checksum_sha256, uploaded_by, uploaded_at
      ) VALUES (
        ${f.reactionId}, ${f.orderId}, 'ab1', 'sample_a_1.ab1',
        'local', ${`results/${f.orderId}/${f.reactionId}/r1/ab1`},
        'application/octet-stream', 1024,
        'aaa', ${f.userId}, '2026-06-16T10:00:00Z'
      )
    `;
    await query`
      INSERT INTO result_files (
        reaction_id, order_id, file_kind, original_filename,
        storage_provider, storage_key, mime_type, file_size_bytes,
        checksum_sha256, uploaded_by, uploaded_at
      ) VALUES (
        ${f.reactionId}, ${f.orderId}, 'seq', 'sample_a_1.seq',
        'local', ${`results/${f.orderId}/${f.reactionId}/r2/seq`},
        'application/octet-stream', 512,
        'bbb', ${f.userId}, '2026-06-17T08:30:00Z'
      )
    `;

    const rows = await listSangerOperationalReportRows();
    const match = rows.find((r) => r.orderId === f.orderId);

    assert(match, `report should include order ${f.orderId}`);
    assertEquals(match.resultFileCount, 2, "should count both result files");

    const latestStr = match.latestResultUploadedAt instanceof Date
      ? match.latestResultUploadedAt.toISOString()
      : String(match.latestResultUploadedAt);
    assert(
      latestStr.startsWith("2026-06-17"),
      `latest upload should be 2026-06-17, got ${latestStr}`,
    );
  } finally {
    await cleanupFixtures(f);
  }
});

Deno.test("sanger operational report excludes soft-deleted result files from count", async () => {
  const suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  const f = await createFixtures(suffix);

  try {
    // Insert one active and one soft-deleted result file
    await query`
      INSERT INTO result_files (
        reaction_id, order_id, file_kind, original_filename,
        storage_provider, storage_key, mime_type, file_size_bytes,
        checksum_sha256, uploaded_by, uploaded_at
      ) VALUES (
        ${f.reactionId}, ${f.orderId}, 'ab1', 'active.ab1',
        'local', ${`results/${f.orderId}/${f.reactionId}/r1/ab1`},
        'application/octet-stream', 1024,
        'aaa', ${f.userId}, '2026-06-16T10:00:00Z'
      )
    `;
    await query`
      INSERT INTO result_files (
        reaction_id, order_id, file_kind, original_filename,
        storage_provider, storage_key, mime_type, file_size_bytes,
        checksum_sha256, uploaded_by, uploaded_at,
        deleted_at, deleted_by
      ) VALUES (
        ${f.reactionId}, ${f.orderId}, 'seq', 'deleted.seq',
        'local', ${`results/${f.orderId}/${f.reactionId}/r2/seq`},
        'application/octet-stream', 512,
        'bbb', ${f.userId}, '2026-06-17T08:30:00Z',
        now(), ${f.userId}
      )
    `;

    const rows = await listSangerOperationalReportRows();
    const match = rows.find((r) => r.orderId === f.orderId);

    assert(match, `report should include order ${f.orderId}`);
    assertEquals(match.resultFileCount, 1, "deleted file excluded from count");

    const latestStr = match.latestResultUploadedAt instanceof Date
      ? match.latestResultUploadedAt.toISOString()
      : String(match.latestResultUploadedAt);
    assert(
      latestStr.startsWith("2026-06-16"),
      `latest upload should be from the active file (06-16), got ${latestStr}`,
    );
  } finally {
    await cleanupFixtures(f);
  }
});

Deno.test("sanger operational report uses customer name for identifier", async () => {
  const suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  const f = await createFixtures(suffix);

  try {
    const rows = await listSangerOperationalReportRows();
    const match = rows.find((r) => r.orderId === f.orderId);

    assert(match, "report row should exist");
    assertEquals(
      match.customerIdentifier,
      "Report Customer",
      "COALESCE should pick customer name over code",
    );
  } finally {
    await cleanupFixtures(f);
  }
});

Deno.test("sanger operational report reflects completed order status and date", async () => {
  const suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  const f = await createFixtures(suffix);

  try {
    // Transition order to completed
    await query`
      UPDATE orders
      SET status = 'completed', completed_date = '2026-06-20'
      WHERE id = ${f.orderId}
    `;

    const rows = await listSangerOperationalReportRows();
    const match = rows.find((r) => r.orderId === f.orderId);

    assert(match, "report row should exist");
    assertEquals(match.orderStatus, "completed", "order status updated");

    const completedStr = match.completedDate instanceof Date
      ? match.completedDate.toISOString()
      : String(match.completedDate);
    assert(
      completedStr.startsWith("2026-06-20"),
      `completedDate should be 2026-06-20, got ${completedStr}`,
    );
  } finally {
    await cleanupFixtures(f);
  }
});
