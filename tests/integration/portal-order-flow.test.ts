import { query, queryOne } from "../../lib/db/query.ts";
import {
  createPortalSangerOrderWithSamples,
  deletePortalDraftOrder,
  revokePortalOrder,
  submitPortalOrder,
  updatePortalDraftOrder,
} from "../../lib/domain/order.ts";
import { transitionSampleStatus } from "../../lib/domain/sample.ts";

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

async function assertRejects(fn: () => Promise<unknown>, message: string) {
  try {
    await fn();
  } catch {
    return;
  }
  throw new Error(message);
}

async function orderState(orderId: string) {
  return await queryOne<{
    order_status: string;
    order_date: string | null;
    sample_statuses: string[];
    audit_count: string;
  }>`
    SELECT
      o.status AS order_status,
      o.order_date::text AS order_date,
      ARRAY_AGG(DISTINCT s.status ORDER BY s.status) AS sample_statuses,
      (
        SELECT COUNT(*)::text
        FROM audit_log al
        WHERE (al.entity_type = 'order' AND al.entity_id = o.id::text)
          OR (al.entity_type = 'sample' AND al.entity_id IN (
            SELECT id::text FROM samples WHERE order_id = o.id
          ))
      ) AS audit_count
    FROM orders o
    JOIN samples s ON s.order_id = o.id
    WHERE o.id = ${orderId}
    GROUP BY o.id
  `;
}

async function orderReactions(orderId: string) {
  return await queryOne<
    { sequencing_config: { reactions?: unknown[] } | null }
  >`
    SELECT sequencing_config
    FROM order_items
    WHERE order_id = ${orderId} AND service_type = 'sanger'
    LIMIT 1
  `;
}

Deno.test("portal order submit/revoke respects physical sample receipt boundary", async () => {
  const suffix = crypto.randomUUID();
  const user = await queryOne<{ id: string }>`
    INSERT INTO users (username, email, password_hash, display_name)
    VALUES (${`flow_${suffix}`}, ${`flow_${suffix}@test.example.com`}, 'x', 'Portal Flow')
    RETURNING id
  `;
  assert(user, "user should be created");

  const customer = await queryOne<{ id: string }>`
    INSERT INTO customers (customer_code, name, user_id, created_by, updated_by)
    VALUES (${`C-${
    suffix.slice(0, 8)
  }`}, 'Portal Flow Customer', ${user.id}, ${user.id}, ${user.id})
    RETURNING id
  `;
  assert(customer, "customer should be created");

  const order = await createPortalSangerOrderWithSamples({
    status: "draft",
    reactions: [{
      sampleName: `SAMPLE-${suffix.slice(0, 8)}`,
      templateType: "菌样",
      sequencingRequirement: "单向",
      primerType: "通用",
      primerName: "M13-47",
    }],
  }, user.id);

  try {
    assertEquals(await orderState(order.id), {
      order_status: "draft",
      order_date: null,
      sample_statuses: ["draft"],
      audit_count: "0",
    }, "draft save should not audit or set order date");

    assert(await submitPortalOrder(order.id, customer.id, user.id), "submit");
    const submitted = await orderState(order.id);
    assertEquals(submitted?.order_status, "submitted", "order submitted");
    assert(submitted?.order_date, "submitted order should set order date");
    assertEquals(
      submitted?.sample_statuses,
      ["submitted"],
      "samples submitted",
    );
    assertEquals(submitted?.audit_count, "0", "submit should not audit");

    assert(await revokePortalOrder(order.id, customer.id, user.id), "revoke");
    assertEquals(await orderState(order.id), {
      order_status: "draft",
      order_date: null,
      sample_statuses: ["draft"],
      audit_count: "0",
    }, "revoke before receipt should return to draft without audit");

    assert(await submitPortalOrder(order.id, customer.id, user.id), "resubmit");
    const sample = await queryOne<{ id: string }>`
      SELECT id FROM samples WHERE order_id = ${order.id} LIMIT 1
    `;
    assert(sample, "sample should exist");
    await transitionSampleStatus(sample.id, "received", user.id);

    await assertRejects(
      () => revokePortalOrder(order.id, customer.id, user.id),
      "revoke should fail after sample receipt",
    );
    const received = await orderState(order.id);
    assertEquals(
      received?.order_status,
      "submitted",
      "order remains submitted",
    );
    assertEquals(
      received?.sample_statuses,
      ["received"],
      "sample remains received",
    );
    assertEquals(received?.audit_count, "1", "receipt creates first audit row");
    assertEquals(
      await deletePortalDraftOrder(order.id, customer.id),
      false,
      "non-draft order cannot be hard deleted",
    );
  } finally {
    await query`DELETE FROM audit_log WHERE entity_id IN (
      SELECT id::text FROM samples WHERE order_id = ${order.id}
      UNION ALL SELECT ${order.id}
    )`;
    await query`DELETE FROM samples WHERE order_id = ${order.id}`;
    await query`DELETE FROM order_items WHERE order_id = ${order.id}`;
    await query`DELETE FROM orders WHERE id = ${order.id}`;
    await query`DELETE FROM customers WHERE id = ${customer.id}`;
    await query`DELETE FROM users WHERE id = ${user.id}`;
  }
});

Deno.test("submitting a draft re-validates required Sanger fields", async () => {
  const suffix = crypto.randomUUID();
  const user = await queryOne<{ id: string }>`
    INSERT INTO users (username, email, password_hash, display_name)
    VALUES (${`flow_${suffix}`}, ${`flow_${suffix}@test.example.com`}, 'x', 'Portal Flow')
    RETURNING id
  `;
  assert(user, "user should be created");

  const customer = await queryOne<{ id: string }>`
    INSERT INTO customers (customer_code, name, user_id, created_by, updated_by)
    VALUES (${`C-${
    suffix.slice(0, 8)
  }`}, 'Portal Flow Customer', ${user.id}, ${user.id}, ${user.id})
    RETURNING id
  `;
  assert(customer, "customer should be created");

  const order = await createPortalSangerOrderWithSamples({
    status: "draft",
    reactions: [{
      sampleName: `SAMPLE-${suffix.slice(0, 8)}`,
      templateType: "",
      sequencingRequirement: "",
      primerType: "",
      primerName: "",
    }],
  }, user.id);

  try {
    await assertRejects(
      () => submitPortalOrder(order.id, customer.id, user.id),
      "submit should reject incomplete draft data",
    );
    assertEquals(await orderState(order.id), {
      order_status: "draft",
      order_date: null,
      sample_statuses: ["draft"],
      audit_count: "0",
    }, "invalid draft should remain unsubmitted");
  } finally {
    await query`DELETE FROM audit_log WHERE entity_id IN (
      SELECT id::text FROM samples WHERE order_id = ${order.id}
      UNION ALL SELECT ${order.id}
    )`;
    await query`DELETE FROM samples WHERE order_id = ${order.id}`;
    await query`DELETE FROM order_items WHERE order_id = ${order.id}`;
    await query`DELETE FROM orders WHERE id = ${order.id}`;
    await query`DELETE FROM customers WHERE id = ${customer.id}`;
    await query`DELETE FROM users WHERE id = ${user.id}`;
  }
});

Deno.test("updating a draft keeps the same order record", async () => {
  const suffix = crypto.randomUUID();
  const user = await queryOne<{ id: string }>`
    INSERT INTO users (username, email, password_hash, display_name)
    VALUES (${`flow_${suffix}`}, ${`flow_${suffix}@test.example.com`}, 'x', 'Portal Flow')
    RETURNING id
  `;
  assert(user, "user should be created");

  const customer = await queryOne<{ id: string }>`
    INSERT INTO customers (customer_code, name, user_id, created_by, updated_by)
    VALUES (${`C-${
    suffix.slice(0, 8)
  }`}, 'Portal Flow Customer', ${user.id}, ${user.id}, ${user.id})
    RETURNING id
  `;
  assert(customer, "customer should be created");

  const order = await createPortalSangerOrderWithSamples({
    status: "draft",
    notes: "draft notes",
    reactions: [{
      sampleName: `SAMPLE-${suffix.slice(0, 8)}`,
      templateType: "菌样",
      sequencingRequirement: "单向",
      primerType: "通用",
      primerName: "M13-47",
    }],
  }, user.id);
  let updatedOrderId = order.id;

  try {
    const updated = await updatePortalDraftOrder(order.id, {
      status: "draft",
      notes: "updated notes",
      reactions: [{
        sampleName: `UPDATED-${suffix.slice(0, 8)}`,
        templateType: "质粒",
        sequencingRequirement: "双向",
        primerType: "自带",
        primerName: "T7",
      }],
    }, user.id);
    updatedOrderId = updated.id;

    assertEquals(updated.id, order.id, "draft update should keep order id");
    const state = await orderState(order.id);
    assertEquals(state?.order_status, "draft", "updated order stays draft");

    const reactions = await orderReactions(order.id);
    assertEquals(
      reactions?.sequencing_config?.reactions?.length,
      1,
      "updated draft keeps one reaction",
    );
    assertEquals(
      await queryOne<{ count: string }>`
        SELECT COUNT(*)::text AS count FROM orders WHERE id = ${order.id}
      `,
      { count: "1" },
      "draft update should not create a new order row",
    );
  } finally {
    await query`DELETE FROM audit_log WHERE entity_id IN (
      SELECT id::text FROM samples WHERE order_id IN (${order.id}, ${updatedOrderId})
      UNION ALL SELECT ${order.id}
      UNION ALL SELECT ${updatedOrderId}
    )`;
    await query`DELETE FROM samples WHERE order_id IN (${order.id}, ${updatedOrderId})`;
    await query`DELETE FROM order_items WHERE order_id IN (${order.id}, ${updatedOrderId})`;
    await query`DELETE FROM orders WHERE id IN (${order.id}, ${updatedOrderId})`;
    await query`DELETE FROM customers WHERE id = ${customer.id}`;
    await query`DELETE FROM users WHERE id = ${user.id}`;
  }
});
