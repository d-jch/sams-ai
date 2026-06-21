/**
 * Route-level integration tests for PATCH /api/v1/samples/:id
 *
 * Tests the receive flow through the actual HTTP handler, including:
 * - Permission enforcement (sample:receive or sample:update required)
 * - Happy path receive via PATCH with status "received"
 * - Idempotent repeat receive
 * - 403 for users without receive permission
 */
import { query, queryOne } from "../../lib/db/query.ts";
import { createSample } from "../../lib/domain/sample.ts";
import { handler } from "../../routes/api/v1/samples/[id].ts";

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

interface TestContext {
  userId: string;
  customerId: string;
  sampleId: string;
}

async function seed(): Promise<TestContext> {
  const suffix = crypto.randomUUID().slice(0, 8);

  const user = await queryOne<{ id: string }>`
    INSERT INTO users (username, email, password_hash, display_name)
    VALUES (${`route_${suffix}`}, ${`route_${suffix}@test.example.com`}, 'x', 'Route Test User')
    RETURNING id
  `;
  assert(user, "user should be created");

  const customer = await queryOne<{ id: string }>`
    INSERT INTO customers (customer_code, name, user_id, created_by, updated_by)
    VALUES (${`RT-${suffix}`}, 'Route Customer', ${user.id}, ${user.id}, ${user.id})
    RETURNING id
  `;
  assert(customer, "customer should be created");

  const sampleType = await queryOne<{ id: number }>`
    SELECT id FROM sample_types ORDER BY id LIMIT 1
  `;
  assert(sampleType, "seed sample_type should exist");

  const sample = await createSample(
    {
      sampleName: `Route ${suffix}`,
      sampleTypeId: sampleType.id,
      customerId: customer.id,
    },
    user.id,
  );

  return {
    userId: user.id,
    customerId: customer.id,
    sampleId: sample.id,
  };
}

async function cleanup(ctx: TestContext) {
  await query`DELETE FROM audit_log WHERE entity_type = 'sample' AND entity_id = ${ctx.sampleId}`;
  await query`DELETE FROM audit_log WHERE user_id = ${ctx.userId}`;
  await query`DELETE FROM sample_custody_events WHERE sample_id = ${ctx.sampleId}`;
  await query`DELETE FROM sample_qc_results WHERE sample_id = ${ctx.sampleId}`;
  await query`DELETE FROM samples WHERE id = ${ctx.sampleId}`;
  await query`DELETE FROM customers WHERE id = ${ctx.customerId}`;
  await query`DELETE FROM users WHERE id = ${ctx.userId}`;
}

interface MockHandlerContext {
  req: Request;
  params: { id: string };
  state: {
    requestId: string;
    user: {
      id: string;
      username: string;
      email: string;
      displayName: string;
      permissions: string[];
    };
  };
}

/**
 * Build a mock Fresh handler context for the PATCH handler.
 */
function buildPatchContext(
  sampleId: string,
  body: Record<string, unknown>,
  permissions: string[],
  userId: string,
): MockHandlerContext {
  const req = new Request(`http://localhost/api/v1/samples/${sampleId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  return {
    req,
    params: { id: sampleId },
    state: {
      requestId: "test-request",
      user: {
        id: userId,
        username: "test",
        email: "test@example.com",
        displayName: "Test",
        permissions,
      },
    },
  };
}

async function callPatch(ctx: MockHandlerContext): Promise<Response> {
  // Handler is typed as a Fresh define.handlers() export; cast to callable.
  const patchFn = (handler as Record<string, unknown>).PATCH as (
    ctx: MockHandlerContext,
  ) => Promise<Response>;
  return await patchFn(ctx);
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

Deno.test("PATCH receive: happy path with sample:receive permission", async () => {
  const testCtx = await seed();
  try {
    const ctx = buildPatchContext(
      testCtx.sampleId,
      { status: "received" },
      ["sample:receive"],
      testCtx.userId,
    );

    const res = await callPatch(ctx);
    assertEquals(res.status, 200, "should return 200");

    const json = await res.json();
    assert(json.data, "response should have data");
    assertEquals(json.data.status, "received", "status should be received");
    assertEquals(
      json.meta.alreadyReceived,
      false,
      "should not be already received",
    );

    // Verify DB state
    const dbRow = await queryOne<{
      status: string;
      received_date: string | null;
      received_by: string | null;
    }>`SELECT status, received_date, received_by FROM samples WHERE id = ${testCtx.sampleId}`;
    assert(dbRow, "sample should exist");
    assertEquals(dbRow.status, "received", "DB status should be received");
    assert(dbRow.received_date, "DB received_date should be set");
    assertEquals(
      dbRow.received_by,
      testCtx.userId,
      "DB received_by should match",
    );
  } finally {
    await cleanup(testCtx);
  }
});

Deno.test("PATCH receive: happy path with sample:update permission", async () => {
  const testCtx = await seed();
  try {
    const ctx = buildPatchContext(
      testCtx.sampleId,
      { status: "received" },
      ["sample:update"],
      testCtx.userId,
    );

    const res = await callPatch(ctx);
    assertEquals(res.status, 200, "should return 200");

    const json = await res.json();
    assertEquals(json.data.status, "received", "status should be received");
  } finally {
    await cleanup(testCtx);
  }
});

Deno.test("PATCH receive: idempotent repeat receive", async () => {
  const testCtx = await seed();
  try {
    // First receive
    const ctx1 = buildPatchContext(
      testCtx.sampleId,
      { status: "received" },
      ["sample:receive"],
      testCtx.userId,
    );
    const res1 = await callPatch(ctx1);
    assertEquals(res1.status, 200, "first receive should return 200");
    const json1 = await res1.json();
    assertEquals(
      json1.meta.alreadyReceived,
      false,
      "first receive: not already received",
    );

    // Second receive (idempotent)
    const ctx2 = buildPatchContext(
      testCtx.sampleId,
      { status: "received" },
      ["sample:receive"],
      testCtx.userId,
    );
    const res2 = await callPatch(ctx2);
    assertEquals(res2.status, 200, "repeat receive should return 200");
    const json2 = await res2.json();
    assertEquals(
      json2.meta.alreadyReceived,
      true,
      "repeat receive: already received",
    );
    assertEquals(
      json2.data.status,
      "received",
      "repeat receive: status stays received",
    );
  } finally {
    await cleanup(testCtx);
  }
});

Deno.test("PATCH receive: returns 403 without receive permission", async () => {
  const testCtx = await seed();
  try {
    const ctx = buildPatchContext(
      testCtx.sampleId,
      { status: "received" },
      ["order:read"], // no sample:receive or sample:update
      testCtx.userId,
    );

    const res = await callPatch(ctx);
    assertEquals(res.status, 403, "should return 403");

    const json = await res.json();
    assertEquals(
      json.error.code,
      "FORBIDDEN",
      "error code should be FORBIDDEN",
    );
  } finally {
    await cleanup(testCtx);
  }
});

Deno.test("PATCH receive: accepts optional notes field", async () => {
  const testCtx = await seed();
  try {
    const ctx = buildPatchContext(
      testCtx.sampleId,
      { status: "received", notes: "Received in good condition" },
      ["sample:receive"],
      testCtx.userId,
    );

    const res = await callPatch(ctx);
    assertEquals(res.status, 200, "should return 200");

    const json = await res.json();
    assertEquals(json.data.status, "received", "status should be received");
  } finally {
    await cleanup(testCtx);
  }
});
