import { query, queryOne } from "../../lib/db/query.ts";
import {
  getPortalServiceByCode,
  listPortalServices,
} from "../../lib/domain/service.ts";
import {
  createPortalSangerOrderWithSamples,
  createPortalServiceRequest,
} from "../../lib/domain/order.ts";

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

Deno.test("service catalog exposes seeded MVP portal services", async () => {
  const services = await listPortalServices();
  const codes = services.map((service) => service.serviceCode).sort();

  assertEquals(codes, [
    "amplicon_sequencing",
    "pcr_product_sequencing",
    "plasmid_sequencing",
    "sanger_sequencing",
  ]);

  const sanger = await getPortalServiceByCode("sanger_sequencing");
  assertEquals(sanger.nameZh, "Sanger 测序");
  assertEquals(sanger.activeVersion?.status, "active");
  assert(sanger.requirements?.length, "requirements should be seeded");
  assert(sanger.resultSchemas?.length, "result schemas should be seeded");
  assert(sanger.pricingRules?.length, "pricing rules should be seeded");
});

Deno.test("portal Sanger order locks service catalog version on order item", async () => {
  const suffix = crypto.randomUUID();
  const user = await queryOne<{ id: string }>`
    INSERT INTO users (username, email, password_hash, display_name)
    VALUES (${`svc_${suffix}`}, ${`svc_${suffix}@test.example.com`}, 'x', 'Service Catalog User')
    RETURNING id
  `;
  assert(user, "user should be created");

  const customer = await queryOne<{ id: string }>`
    INSERT INTO customers (customer_code, name, user_id, created_by, updated_by)
    VALUES (${`SC-${
    suffix.slice(0, 8)
  }`}, 'Service Catalog Customer', ${user.id}, ${user.id}, ${user.id})
    RETURNING id
  `;
  assert(customer, "customer should be created");

  const order = await createPortalSangerOrderWithSamples({
    status: "submitted",
    reactions: [{
      sampleName: `SVC-${suffix.slice(0, 8)}`,
      templateType: "菌样",
      sequencingRequirement: "单向",
      primerType: "通用",
      primerName: "M13F",
    }],
  }, user.id);

  try {
    const item = await queryOne<{
      id: string;
      service_code: string | null;
      service_id: string | null;
      service_version_id: string | null;
      version_status: string | null;
    }>`
      SELECT oi.service_code, oi.service_id, oi.service_version_id,
             sv.status AS version_status
      FROM order_items oi
      LEFT JOIN service_versions sv ON sv.id = oi.service_version_id
      WHERE oi.order_id = ${order.id}
      LIMIT 1
    `;

    assert(item, "order item should exist");
    assertEquals(item.service_code, "sanger_sequencing");
    assert(item.service_id, "service_id should be set");
    assert(item.service_version_id, "service_version_id should be set");
    assertEquals(item.version_status, "active");
  } finally {
    await query`DELETE FROM result_files WHERE order_id = ${order.id}`;
    await query`DELETE FROM samples WHERE order_id = ${order.id}`;
    await query`DELETE FROM order_item_reactions WHERE order_item_id IN (
      SELECT id FROM order_items WHERE order_id = ${order.id}
    )`;
    await query`DELETE FROM order_items WHERE order_id = ${order.id}`;
    await query`DELETE FROM orders WHERE id = ${order.id}`;
    await query`DELETE FROM customers WHERE id = ${customer.id}`;
    await query`DELETE FROM users WHERE id = ${user.id}`;
  }
});

Deno.test("portal non-Sanger service request creates submitted order item", async () => {
  const suffix = crypto.randomUUID();
  const user = await queryOne<{ id: string }>`
    INSERT INTO users (username, email, password_hash, display_name)
    VALUES (${`svc_req_${suffix}`}, ${`svc_req_${suffix}@test.example.com`}, 'x', 'Service Request User')
    RETURNING id
  `;
  assert(user, "user should be created");

  const customer = await queryOne<{ id: string }>`
    INSERT INTO customers (customer_code, name, user_id, created_by, updated_by)
    VALUES (${`SR-${
    suffix.slice(0, 8)
  }`}, 'Service Request Customer', ${user.id}, ${user.id}, ${user.id})
    RETURNING id
  `;
  assert(customer, "customer should be created");

  const order = await createPortalServiceRequest({
    serviceCode: "amplicon_sequencing",
    projectName: `Amplicon ${suffix.slice(0, 8)}`,
    sampleCount: 12,
    requirements: "16S V3-V4 region with standard diversity analysis",
  }, user.id);

  try {
    assertEquals(order.status, "submitted");

    const item = await queryOne<{
      id: string;
      service_code: string | null;
      service_type: string;
      service_id: string | null;
      service_version_id: string | null;
      quantity: number;
      sequencing_config: {
        requestType?: string;
        serviceCode?: string;
        projectName?: string;
        sampleCount?: number;
        requiresQuote?: boolean;
      } | null;
    }>`
      SELECT id, service_code, service_type, service_id, service_version_id,
             quantity, sequencing_config
      FROM order_items
      WHERE order_id = ${order.id}
      LIMIT 1
    `;

    assert(item, "order item should exist");
    assertEquals(item.service_code, "amplicon_sequencing");
    assertEquals(item.service_type, "ngs");
    assert(item.service_id, "service_id should be set");
    assert(item.service_version_id, "service_version_id should be set");
    assertEquals(item.quantity, 12);
    assertEquals(item.sequencing_config?.requestType, "service_request");
    assertEquals(item.sequencing_config?.serviceCode, "amplicon_sequencing");
    assertEquals(item.sequencing_config?.requiresQuote, true);

    const task = await queryOne<{
      queue_code: string;
      task_type: string;
      status: string;
      order_item_id: string | null;
      input_payload: { sampleCount?: number; serviceCode?: string } | null;
    }>`
      SELECT wq.queue_code, lt.task_type, lt.status, lt.order_item_id,
             lt.input_payload
      FROM lab_tasks lt
      JOIN work_queues wq ON wq.id = lt.queue_id
      WHERE lt.order_id = ${order.id}
      LIMIT 1
    `;

    assert(task, "lab task should be created");
    assertEquals(task.queue_code, "sample_receiving");
    assertEquals(task.task_type, "receive");
    assertEquals(task.status, "pending");
    assertEquals(task.order_item_id, item.id);
    assertEquals(task.input_payload?.serviceCode, "amplicon_sequencing");
    assertEquals(task.input_payload?.sampleCount, 12);
  } finally {
    await query`DELETE FROM lab_tasks WHERE order_id = ${order.id}`;
    await query`DELETE FROM result_files WHERE order_id = ${order.id}`;
    await query`DELETE FROM samples WHERE order_id = ${order.id}`;
    await query`DELETE FROM order_item_reactions WHERE order_item_id IN (
      SELECT id FROM order_items WHERE order_id = ${order.id}
    )`;
    await query`DELETE FROM order_items WHERE order_id = ${order.id}`;
    await query`DELETE FROM orders WHERE id = ${order.id}`;
    await query`DELETE FROM customers WHERE id = ${customer.id}`;
    await query`DELETE FROM users WHERE id = ${user.id}`;
  }
});
