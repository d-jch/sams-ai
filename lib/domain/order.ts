import { query, queryOne } from "../db/query.ts";
import { withTransaction } from "../db/transaction.ts";
import { paginateParams, paginatedResult } from "../pagination.ts";
import { NotFoundError, ValidationError, ConflictError } from "../errors.ts";
import { logAudit } from "../audit.ts";
import type {
  Order,
  OrderItem,
  OrderFilter,
  OrderStatus,
  OrderWithRelations,
  PaginatedResult,
} from "./types.ts";

const VALID_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  draft: ["quoted", "confirmed", "cancelled"],
  quoted: ["confirmed", "cancelled"],
  confirmed: ["in_progress", "cancelled"],
  in_progress: ["completed", "cancelled"],
  completed: ["invoiced"],
  invoiced: ["paid"],
  paid: [],
  cancelled: [],
};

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

  const rows = await query<any>(
    `SELECT * FROM orders WHERE ${where} ORDER BY created_at DESC LIMIT $${idx++} OFFSET $${idx}`,
    ...args,
    limit,
    offset,
  );

  return paginatedResult(rows.map(rowToOrder), total, page, limit);
}

export async function getOrderById(id: string): Promise<OrderWithRelations> {
  const row = await queryOne<any>`
    SELECT o.*, c.name as customer_name, c.customer_code
    FROM orders o
    LEFT JOIN customers c ON c.id = o.customer_id
    WHERE o.id = ${id} AND o.deleted_at IS NULL
  `;
  if (!row) throw new NotFoundError("Order", id);

  const items = await query<any>`
    SELECT * FROM order_items WHERE order_id = ${id} ORDER BY line_number
  `;

  return {
    ...rowToOrder(row),
    customer: row.customer_name
      ? { id: row.customer_id, name: row.customer_name, customerCode: row.customer_code }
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
    SELECT 'ORD-' || TO_CHAR(now(), 'YYYYMMDD') || '-' || LPAD((COALESCE(MAX(SUBSTRING(order_code FROM 14)::int), 0) + 1)::text, 4, '0') as code
    FROM orders WHERE order_code LIKE 'ORD-' || TO_CHAR(now(), 'YYYYMMDD') || '-%'
  `;
  const orderCode = codeRow?.code ?? `ORD-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-0001`;

  const row = await withTransaction(async (client) => {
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
            item.sequencingConfig ? JSON.stringify(item.sequencingConfig) : null,
          ],
        );
      }
    }

    return order;
  });

  await logAudit({ userId, action: "CREATE", entityType: "order", entityId: row.id });

  return rowToOrder(row);
}

export async function transitionOrderStatus(
  id: string,
  newStatus: OrderStatus,
  userId: string,
): Promise<Order> {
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
  const row = await queryOne<any>(
    `UPDATE orders SET ${updates.join(", ")} WHERE id = $${args.length} RETURNING *`,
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

  const row = await queryOne<any>`
    INSERT INTO order_items (order_id, line_number, service_type, service_name, description, quantity, unit_price, total_price, sequencing_config)
    VALUES (${orderId}, ${lineNumber}, ${input.serviceType}, ${input.serviceName}, ${input.description ?? null}, ${input.quantity ?? 1}, ${input.unitPrice ?? null}, ${input.unitPrice ? totalPrice : null}, ${input.sequencingConfig ? JSON.stringify(input.sequencingConfig) : null})
    RETURNING *
  `;
  return rowToOrderItem(row!);
}
