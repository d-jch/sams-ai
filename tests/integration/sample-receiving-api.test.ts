import { query, queryOne } from "../../lib/db/query.ts";
import {
  createSample,
  transitionSampleStatus,
} from "../../lib/domain/sample.ts";

function assert(
  condition: unknown,
  message = "assertion failed",
): asserts condition {
  if (!condition) throw new Error(message);
}

function assertEquals<T>(actual: T, expected: T, message = "values differ") {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      `${message}: expected ${JSON.stringify(expected)}, got ${
        JSON.stringify(actual)
      }`,
    );
  }
}

interface TestContext {
  userId: string;
  customerId: string;
  sampleTypeId: number;
  sampleId: string;
}

async function seed(): Promise<TestContext> {
  const suffix = crypto.randomUUID().slice(0, 8);

  const user = await queryOne<{ id: string }>`
    INSERT INTO users (username, email, password_hash, display_name)
    VALUES (${`recv_${suffix}`}, ${`recv_${suffix}@test.example.com`}, 'x', 'Receiving Test User')
    RETURNING id
  `;
  assert(user, "user should be created");

  const customer = await queryOne<{ id: string }>`
    INSERT INTO customers (customer_code, name, user_id, created_by, updated_by)
    VALUES (${`RC-${suffix}`}, 'Receiving Customer', ${user.id}, ${user.id}, ${user.id})
    RETURNING id
  `;
  assert(customer, "customer should be created");

  const sampleType = await queryOne<{ id: number }>`
    SELECT id FROM sample_types ORDER BY id LIMIT 1
  `;
  assert(sampleType, "seed sample_type should exist");

  const sample = await createSample(
    {
      sampleName: `Recv ${suffix}`,
      sampleTypeId: sampleType.id,
      customerId: customer.id,
      orderId: undefined,
    },
    user.id,
  );

  assertEquals(
    sample.status,
    "registered",
    "created sample should be registered",
  );
  assertEquals(
    sample.receivedDate,
    null,
    "created sample should have no received date",
  );

  return {
    userId: user.id,
    customerId: customer.id,
    sampleTypeId: sampleType.id,
    sampleId: sample.id,
  };
}

async function cleanup(ctx: TestContext) {
  await query`DELETE FROM audit_log WHERE entity_type = 'sample' AND entity_id = ${ctx.sampleId}`;
  await query`DELETE FROM sample_custody_events WHERE sample_id = ${ctx.sampleId}`;
  await query`DELETE FROM sample_qc_results WHERE sample_id = ${ctx.sampleId}`;
  await query`DELETE FROM samples WHERE id = ${ctx.sampleId}`;
  await query`DELETE FROM customers WHERE id = ${ctx.customerId}`;
  await query`DELETE FROM users WHERE id = ${ctx.userId}`;
}

Deno.test("sample receive happy path sets received_date and received_by", async () => {
  const ctx = await seed();
  try {
    const updated = await transitionSampleStatus(
      ctx.sampleId,
      "received",
      ctx.userId,
      undefined,
      { allowSameStatus: true },
    );

    assertEquals(updated.status, "received", "status should be received");
    assert(updated.receivedDate, "receivedDate should be set");
    assertEquals(
      updated.receivedBy,
      ctx.userId,
      "receivedBy should match acting user",
    );

    const dbRow = await queryOne<
      {
        status: string;
        received_date: string | null;
        received_by: string | null;
      }
    >`
      SELECT status, received_date, received_by FROM samples WHERE id = ${ctx.sampleId}
    `;
    assert(dbRow, "sample row should exist");
    assertEquals(dbRow.status, "received", "db status should be received");
    assert(dbRow.received_date, "db received_date should be set");
    assertEquals(
      dbRow.received_by,
      ctx.userId,
      "db received_by should match acting user",
    );
  } finally {
    await cleanup(ctx);
  }
});

Deno.test("repeat receive is idempotent and returns existing received state", async () => {
  const ctx = await seed();
  try {
    const first = await transitionSampleStatus(
      ctx.sampleId,
      "received",
      ctx.userId,
      undefined,
      { allowSameStatus: true },
    );
    assert(first.receivedDate, "first receive should set receivedDate");

    const second = await transitionSampleStatus(
      ctx.sampleId,
      "received",
      ctx.userId,
      undefined,
      { allowSameStatus: true },
    );

    assertEquals(
      second.status,
      "received",
      "repeat receive should keep received status",
    );
    assertEquals(
      second.receivedDate,
      first.receivedDate,
      "repeat receive should not change receivedDate",
    );
    assertEquals(
      second.receivedBy,
      first.receivedBy,
      "repeat receive should not change receivedBy",
    );

    const dbRow = await queryOne<
      {
        status: string;
        received_date: string | null;
        received_by: string | null;
      }
    >`
      SELECT status, received_date, received_by FROM samples WHERE id = ${ctx.sampleId}
    `;
    assert(dbRow, "sample row should exist after repeat receive");
    assertEquals(dbRow.status, "received", "db status should stay received");
    assertEquals(
      dbRow.received_date,
      first.receivedDate,
      "db received_date should stay stable",
    );
    assertEquals(
      dbRow.received_by,
      first.receivedBy,
      "db received_by should stay stable",
    );
  } finally {
    await cleanup(ctx);
  }
});
