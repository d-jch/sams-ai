import { query, queryOne } from "../db/query.ts";
import { withTransaction } from "../db/transaction.ts";
import { paginatedResult, paginateParams } from "../pagination.ts";
import { ConflictError, NotFoundError, ValidationError } from "../errors.ts";
import { logAudit } from "../audit.ts";
import type {
  Order,
  OrderFilter,
  OrderItem,
  OrderStatus,
  OrderWithRelations,
  PaginatedResult,
} from "./types.ts";

type PortalSangerReactionInput = {
  sampleName: string;
  templateType: string;
  resistance?: string;
  vectorName?: string;
  insertLengthBp?: number;
  sampleNotes?: string;
  sequencingRequirement: string;
  primerType: string;
  primerName: string;
  primerSequence?: string;
};

type PortalSangerOrderInput = {
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  notes?: string;
  status?: "draft" | "submitted";
  reactions: PortalSangerReactionInput[];
};

const VALID_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  draft: ["submitted", "quoted", "confirmed", "cancelled"],
  submitted: ["draft", "cancelled"],
  quoted: ["confirmed", "cancelled"],
  confirmed: ["in_progress", "cancelled"],
  in_progress: ["completed", "cancelled"],
  completed: ["invoiced"],
  invoiced: ["paid"],
  paid: [],
  cancelled: [],
};

// deno-lint-ignore no-explicit-any
function rowToOrder(row: any): Order {
  return {
    id: row.id,
    orderCode: row.order_code,
    customerId: row.customer_id,
    status: row.status,
    orderDate: row.order_date,
    dueDate: row.due_date,
    completedDate: row.completed_date,
    quoteAmount: row.quote_amount,
    quoteCurrency: row.quote_currency,
    quoteNotes: row.quote_notes,
    quoteValidUntil: row.quote_valid_until,
    priority: row.priority,
    contactName: row.contact_name,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    deliveryMethod: row.delivery_method,
    deliveryAddress: row.delivery_address,
    trackingNumber: row.tracking_number,
    notes: row.notes,
    internalNotes: row.internal_notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    createdBy: row.created_by,
    updatedBy: row.updated_by,
    deletedAt: row.deleted_at,
    metadata: row.metadata,
  };
}

// deno-lint-ignore no-explicit-any
function rowToOrderItem(row: any): OrderItem {
  return {
    id: row.id,
    orderId: row.order_id,
    lineNumber: row.line_number,
    serviceType: row.service_type,
    serviceName: row.service_name,
    description: row.description,
    quantity: row.quantity,
    unitPrice: row.unit_price,
    totalPrice: row.total_price,
    currency: row.currency,
    sequencingConfig: row.sequencing_config,
    status: row.status,
    dueDate: row.due_date,
    completedDate: row.completed_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listOrders(
  filter: OrderFilter,
): Promise<PaginatedResult<Order>> {
  const { page, limit, offset } = paginateParams(
    String(filter.page),
    String(filter.limit),
  );

  const conditions: string[] = ["deleted_at IS NULL"];
  const args: unknown[] = [];
  let idx = 1;

  if (filter.status) {
    conditions.push(`status = $${idx++}`);
    args.push(filter.status);
  }
  if (filter.customerId) {
    conditions.push(`customer_id = $${idx++}`);
    args.push(filter.customerId);
  }
  if (filter.priority) {
    conditions.push(`priority = $${idx++}`);
    args.push(filter.priority);
  }
  if (filter.q) {
    conditions.push(
      `(order_code ILIKE $${idx} OR contact_name ILIKE $${idx} OR notes ILIKE $${idx})`,
    );
    args.push(`%${filter.q}%`);
    idx++;
  }

  const where = conditions.join(" AND ");

  const countResult = await queryOne<{ count: string }>(
    `SELECT count(*)::text as count FROM orders WHERE ${where}`,
    ...args,
  );
  const total = parseInt(countResult?.count ?? "0");

  // deno-lint-ignore no-explicit-any
  const rows = await query<any>(
    `SELECT * FROM orders WHERE ${where} ORDER BY created_at DESC LIMIT $${idx++} OFFSET $${idx}`,
    ...args,
    limit,
    offset,
  );

  return paginatedResult(rows.map(rowToOrder), total, page, limit);
}

export async function getOrderById(id: string): Promise<OrderWithRelations> {
  // deno-lint-ignore no-explicit-any
  const row = await queryOne<any>`
    SELECT o.*, c.name as customer_name, c.customer_code
    FROM orders o
    LEFT JOIN customers c ON c.id = o.customer_id
    WHERE o.id = ${id} AND o.deleted_at IS NULL
  `;
  if (!row) throw new NotFoundError("Order", id);

  // deno-lint-ignore no-explicit-any
  const items = await query<any>`
    SELECT * FROM order_items WHERE order_id = ${id} ORDER BY line_number
  `;

  return {
    ...rowToOrder(row),
    customer: row.customer_name
      ? {
        id: row.customer_id,
        name: row.customer_name,
        customerCode: row.customer_code,
      }
      : undefined,
    items: items.map(rowToOrderItem),
  };
}

export async function createOrder(
  input: {
    customerId: string;
    dueDate?: string;
    priority?: string;
    contactName?: string;
    contactEmail?: string;
    contactPhone?: string;
    notes?: string;
    items?: {
      serviceType: string;
      serviceName: string;
      description?: string;
      quantity?: number;
      unitPrice?: number;
      sequencingConfig?: Record<string, unknown>;
    }[];
  },
  userId: string,
): Promise<Order> {
  if (!input.customerId) throw new ValidationError("Customer ID is required");

  const codeRow = await queryOne<{ code: string }>`
    SELECT 'ORD-' || TO_CHAR(now(), 'YYYYMMDD') || '-' || LPAD(nextval('order_code_seq')::text, 4, '0') as code
  `;
  const orderCode = codeRow!.code;

  const row = await withTransaction(async (client) => {
    // deno-lint-ignore no-explicit-any
    const result = await client.queryObject<any>(
      `INSERT INTO orders (order_code, customer_id, due_date, priority, contact_name, contact_email, contact_phone, notes, created_by, updated_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9)
       RETURNING *`,
      [
        orderCode,
        input.customerId,
        input.dueDate ?? null,
        input.priority ?? "normal",
        input.contactName ?? null,
        input.contactEmail ?? null,
        input.contactPhone ?? null,
        input.notes ?? null,
        userId,
      ],
    );
    const order = result.rows[0];

    if (input.items && input.items.length > 0) {
      for (let i = 0; i < input.items.length; i++) {
        const item = input.items[i];
        const totalPrice = (item.unitPrice ?? 0) * (item.quantity ?? 1);
        await client.queryObject(
          `INSERT INTO order_items (order_id, line_number, service_type, service_name, description, quantity, unit_price, total_price, sequencing_config)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            order.id,
            i + 1,
            item.serviceType,
            item.serviceName,
            item.description ?? null,
            item.quantity ?? 1,
            item.unitPrice ?? null,
            item.unitPrice ? totalPrice : null,
            item.sequencingConfig
              ? JSON.stringify(item.sequencingConfig)
              : null,
          ],
        );
      }
    }

    return order;
  });

  await logAudit({
    userId,
    action: "CREATE",
    entityType: "order",
    entityId: row.id,
  });

  return rowToOrder(row);
}

export async function createPortalSangerOrderWithSamples(
  input: PortalSangerOrderInput,
  userId: string,
): Promise<Order> {
  if (!input.reactions.length) {
    throw new ValidationError("At least one sequencing reaction is required");
  }

  for (const reaction of input.reactions) {
    if (!reaction.sampleName.trim()) {
      throw new ValidationError("Sample name is required");
    }
    if (!reaction.templateType.trim()) {
      throw new ValidationError("Sample type is required");
    }
    if (!reaction.sequencingRequirement.trim()) {
      throw new ValidationError("Sequencing requirement is required");
    }
    if (!reaction.primerType.trim()) {
      throw new ValidationError("Primer type is required");
    }
    if (!reaction.primerName.trim()) {
      throw new ValidationError("Primer name is required");
    }
  }

  const customer = await queryOne<{
    id: string;
    contact_name: string | null;
    contact_email: string | null;
    contact_phone: string | null;
  }>`
    SELECT id, contact_name, contact_email, contact_phone
    FROM customers WHERE user_id = ${userId} AND deleted_at IS NULL
  `;
  if (!customer) throw new ValidationError("Customer profile is required");

  const sampleType = await queryOne<{ id: number }>`
    SELECT id FROM sample_types
    WHERE name = 'dna'
    UNION ALL
    SELECT id FROM sample_types
    WHERE NOT EXISTS (SELECT 1 FROM sample_types WHERE name = 'dna')
    ORDER BY id
    LIMIT 1
  `;
  if (!sampleType) throw new ValidationError("Sample type catalog is empty");

  const codeRow = await queryOne<{ code: string }>`
    SELECT 'ORD-' || TO_CHAR(now(), 'YYYYMMDD') || '-' || LPAD(nextval('order_code_seq')::text, 4, '0') as code
  `;
  const orderCode = codeRow!.code;

  const sampleNames = Array.from(
    new Set(input.reactions.map((reaction) => reaction.sampleName.trim())),
  );

  const sampleCodes = await Promise.all(
    sampleNames.map(() =>
      queryOne<{ code: string }>`
        SELECT 'SAM-' || TO_CHAR(now(), 'YYYYMMDD') || '-' || LPAD(nextval('sample_code_seq')::text, 4, '0') as code
      `
    ),
  );

  const sequencingConfig = {
    category: "first_generation",
    serviceType: "sanger",
    reactions: input.reactions,
  };
  const orderStatus = input.status ?? "draft";
  const orderDate = orderStatus === "submitted"
    ? new Date().toISOString().slice(0, 10)
    : null;
  const sampleStatus = orderStatus === "submitted" ? "submitted" : "draft";

  const row = await withTransaction(async (client) => {
    // deno-lint-ignore no-explicit-any
    const orderResult = await client.queryObject<any>({
      text: `INSERT INTO orders (
          order_code, customer_id, status, priority, order_date,
          contact_name, contact_email, contact_phone,
          delivery_method, delivery_address, notes,
          created_by, updated_by
        )
        VALUES ($1, $2, $3, 'normal', $4, $5, $6, $7, $8, $9::jsonb, $10, $11, $11)
        RETURNING *`,
      args: [
        orderCode,
        customer.id,
        orderStatus,
        orderDate,
        input.contactName ?? customer.contact_name,
        input.contactEmail ?? customer.contact_email,
        input.contactPhone ?? customer.contact_phone,
        "email",
        null,
        input.notes ?? null,
        userId,
      ],
    });
    const order = orderResult.rows[0];

    await client.queryObject({
      text: `INSERT INTO order_items (
          order_id, line_number, service_type, service_name,
          description, quantity, sequencing_config, status
        )
        VALUES ($1, 1, 'sanger', 'Sanger 测序', $2, $3, $4::jsonb, 'pending')`,
      args: [
        order.id,
        input.notes ?? null,
        input.reactions.length,
        JSON.stringify(sequencingConfig),
      ],
    });

    for (let i = 0; i < sampleNames.length; i++) {
      const sampleName = sampleNames[i];
      const sampleCode = sampleCodes[i]!.code;
      const reactions = input.reactions.filter((reaction) =>
        reaction.sampleName.trim() === sampleName
      );
      const firstReaction = reactions[0];
      await client.queryObject({
        text: `INSERT INTO samples (
            sample_code, barcode, sample_type_id, sample_name, organism,
            customer_id, collection_date, collection_site,
            volume_ul, concentration_ng_ul, order_id, status,
            created_by, updated_by, metadata
          )
          VALUES ($1, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $12, $13::jsonb)`,
        args: [
          sampleCode,
          sampleType.id,
          sampleName,
          null,
          customer.id,
          null,
          null,
          null,
          null,
          order.id,
          sampleStatus,
          userId,
          JSON.stringify({
            sangerTemplateType: firstReaction?.templateType ?? "",
            resistance: firstReaction?.resistance ?? "",
            vectorName: firstReaction?.vectorName ?? "",
            insertLengthBp: firstReaction?.insertLengthBp ?? null,
            customerNotes: firstReaction?.sampleNotes ?? "",
            reactions,
            portalSubmitted: true,
          }),
        ],
      });
    }

    return order;
  });

  return rowToOrder(row);
}

export async function submitPortalOrder(
  orderId: string,
  customerId: string,
  userId: string,
): Promise<boolean> {
  return await withTransaction(async (client) => {
    const orderResult = await client.queryObject<{ id: string }>({
      text:
        `SELECT id FROM orders WHERE id = $1 AND customer_id = $2 AND status = 'draft' AND deleted_at IS NULL`,
      args: [orderId, customerId],
    });
    if (!orderResult.rows[0]) return false;

    await client.queryObject({
      text:
        `UPDATE orders SET status = 'submitted', order_date = CURRENT_DATE, updated_by = $2 WHERE id = $1`,
      args: [orderId, userId],
    });
    await client.queryObject({
      text:
        `UPDATE samples SET status = 'submitted', updated_by = $2 WHERE order_id = $1 AND status = 'draft'`,
      args: [orderId, userId],
    });
    return true;
  });
}

export async function revokePortalOrder(
  orderId: string,
  customerId: string,
  userId: string,
): Promise<boolean> {
  return await withTransaction(async (client) => {
    const orderResult = await client.queryObject<{
      id: string;
      has_received_sample: boolean;
    }>({
      text: `SELECT o.id,
          EXISTS (
            SELECT 1 FROM samples s
            WHERE s.order_id = o.id
              AND s.deleted_at IS NULL
              AND s.status NOT IN ('draft', 'submitted')
          ) AS has_received_sample
        FROM orders o
        WHERE o.id = $1
          AND o.customer_id = $2
          AND o.status = 'submitted'
          AND o.deleted_at IS NULL`,
      args: [orderId, customerId],
    });
    const order = orderResult.rows[0];
    if (!order) return false;
    if (order.has_received_sample) {
      throw new ConflictError("Cannot revoke an order after sample receipt");
    }

    await client.queryObject({
      text:
        `UPDATE orders SET status = 'draft', order_date = NULL, updated_by = $2 WHERE id = $1`,
      args: [orderId, userId],
    });
    await client.queryObject({
      text:
        `UPDATE samples SET status = 'draft', received_date = NULL, received_by = NULL, updated_by = $2 WHERE order_id = $1 AND status = 'submitted'`,
      args: [orderId, userId],
    });
    return true;
  });
}

export async function deletePortalDraftOrder(
  orderId: string,
  customerId: string,
): Promise<boolean> {
  return await withTransaction(async (client) => {
    const orderResult = await client.queryObject<{ id: string }>({
      text:
        `SELECT id FROM orders WHERE id = $1 AND customer_id = $2 AND status = 'draft' AND deleted_at IS NULL`,
      args: [orderId, customerId],
    });
    if (!orderResult.rows[0]) return false;

    await client.queryObject({
      text: `DELETE FROM samples WHERE order_id = $1`,
      args: [orderId],
    });
    await client.queryObject({
      text: `DELETE FROM order_items WHERE order_id = $1`,
      args: [orderId],
    });
    await client.queryObject({
      text: `DELETE FROM orders WHERE id = $1`,
      args: [orderId],
    });
    return true;
  });
}

export async function transitionOrderStatus(
  id: string,
  newStatus: OrderStatus,
  userId: string,
): Promise<Order> {
  // deno-lint-ignore no-explicit-any
  const existing = await queryOne<any>`
    SELECT * FROM orders WHERE id = ${id} AND deleted_at IS NULL
  `;
  if (!existing) throw new NotFoundError("Order", id);

  const allowed = VALID_ORDER_TRANSITIONS[existing.status as OrderStatus];
  if (!allowed || !allowed.includes(newStatus)) {
    throw new ConflictError(
      `Cannot transition order from '${existing.status}' to '${newStatus}'`,
    );
  }

  const updates = ["status = $1", "updated_by = $2", "updated_at = now()"];
  const args: unknown[] = [newStatus, userId];

  if (newStatus === "completed") {
    updates.push("completed_date = CURRENT_DATE");
  }

  args.push(id);
  // deno-lint-ignore no-explicit-any
  const row = await queryOne<any>(
    `UPDATE orders SET ${
      updates.join(", ")
    } WHERE id = $${args.length} RETURNING *`,
    ...args,
  );

  await logAudit({
    userId,
    action: "STATUS_CHANGE",
    entityType: "order",
    entityId: id,
    changes: { status: { old: existing.status, new: newStatus } },
  });

  return rowToOrder(row!);
}

export async function addOrderItem(
  orderId: string,
  input: {
    serviceType: string;
    serviceName: string;
    description?: string;
    quantity?: number;
    unitPrice?: number;
    sequencingConfig?: Record<string, unknown>;
  },
): Promise<OrderItem> {
  const maxLine = await queryOne<{ max: number }>`
    SELECT COALESCE(MAX(line_number), 0) as max FROM order_items WHERE order_id = ${orderId}
  `;
  const lineNumber = (maxLine?.max ?? 0) + 1;
  const totalPrice = (input.unitPrice ?? 0) * (input.quantity ?? 1);

  // deno-lint-ignore no-explicit-any
  const row = await queryOne<any>`
    INSERT INTO order_items (order_id, line_number, service_type, service_name, description, quantity, unit_price, total_price, sequencing_config)
    VALUES (${orderId}, ${lineNumber}, ${input.serviceType}, ${input.serviceName}, ${
    input.description ?? null
  }, ${input.quantity ?? 1}, ${input.unitPrice ?? null}, ${
    input.unitPrice ? totalPrice : null
  }, ${input.sequencingConfig ? JSON.stringify(input.sequencingConfig) : null})
    RETURNING *
  `;
  return rowToOrderItem(row!);
}
