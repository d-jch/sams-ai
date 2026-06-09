import { execute, query, queryOne } from "../db/query.ts";
import { withTransaction } from "../db/transaction.ts";
import { paginatedResult, paginateParams } from "../pagination.ts";
import { NotFoundError, ValidationError } from "../errors.ts";
import { logAudit } from "../audit.ts";
import type {
  Customer,
  CustomerContact,
  CustomerFilter,
  PaginatedResult,
} from "./types.ts";

// deno-lint-ignore no-explicit-any
function rowToCustomer(row: any): Customer {
  return {
    id: row.id,
    customerCode: row.customer_code,
    name: row.name,
    type: row.type,
    contactName: row.contact_name,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    address: row.address,
    billingInfo: row.billing_info,
    contractType: row.contract_type,
    isActive: row.is_active,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    createdBy: row.created_by,
    updatedBy: row.updated_by,
    deletedAt: row.deleted_at,
    metadata: row.metadata,
  };
}

export async function listCustomers(
  filter: CustomerFilter,
): Promise<PaginatedResult<Customer>> {
  const { page, limit, offset } = paginateParams(
    String(filter.page),
    String(filter.limit),
  );

  const conditions: string[] = ["deleted_at IS NULL"];
  const args: unknown[] = [];
  let paramIdx = 1;

  if (filter.type) {
    conditions.push(`type = $${paramIdx++}`);
    args.push(filter.type);
  }
  if (filter.isActive !== undefined) {
    conditions.push(`is_active = $${paramIdx++}`);
    args.push(filter.isActive);
  }
  if (filter.q) {
    conditions.push(
      `(name ILIKE $${paramIdx} OR customer_code ILIKE $${paramIdx} OR contact_name ILIKE $${paramIdx})`,
    );
    args.push(`%${filter.q}%`);
    paramIdx++;
  }

  const where = conditions.join(" AND ");

  const countResult = await queryOne<{ count: string }>(
    `SELECT count(*)::text as count FROM customers WHERE ${where}`,
    ...args,
  );
  const total = parseInt(countResult?.count ?? "0");

  // deno-lint-ignore no-explicit-any
  const rows = await query<any>(
    `SELECT * FROM customers WHERE ${where} ORDER BY created_at DESC LIMIT $${paramIdx++} OFFSET $${paramIdx}`,
    ...args,
    limit,
    offset,
  );

  return paginatedResult(rows.map(rowToCustomer), total, page, limit);
}

export async function getCustomerById(
  id: string,
): Promise<Customer & { contacts: CustomerContact[] }> {
  // deno-lint-ignore no-explicit-any
  const row = await queryOne<any>`
    SELECT * FROM customers WHERE id = ${id} AND deleted_at IS NULL
  `;
  if (!row) throw new NotFoundError("Customer", id);

  // deno-lint-ignore no-explicit-any
  const contacts = await query<any>`
    SELECT * FROM customer_contacts WHERE customer_id = ${id} ORDER BY is_primary DESC, name
  `;

  return {
    ...rowToCustomer(row),
    // deno-lint-ignore no-explicit-any
    contacts: contacts.map((c: any) => ({
      id: c.id,
      customerId: c.customer_id,
      name: c.name,
      role: c.role,
      email: c.email,
      phone: c.phone,
      isPrimary: c.is_primary,
      createdAt: c.created_at,
      updatedAt: c.updated_at,
    })),
  };
}

export async function createCustomer(
  input: {
    name: string;
    type?: string;
    contactName?: string;
    contactEmail?: string;
    contactPhone?: string;
    address?: Record<string, unknown>;
    billingInfo?: Record<string, unknown>;
    contractType?: string;
    notes?: string;
  },
  userId: string,
): Promise<Customer> {
  if (!input.name) throw new ValidationError("Customer name is required");

  const codeRow = await queryOne<{ code: string }>`
    SELECT 'CUST-' || LPAD(nextval('customer_code_seq')::text, 5, '0') as code
  `;
  const customerCode = codeRow!.code;

  const row = await withTransaction(async (client) => {
    // deno-lint-ignore no-explicit-any
    const result = await client.queryObject<any>(
      `INSERT INTO customers (customer_code, name, type, contact_name, contact_email, contact_phone, address, billing_info, contract_type, notes, created_by, updated_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $11)
       RETURNING *`,
      [
        customerCode,
        input.name,
        input.type ?? "standard",
        input.contactName ?? null,
        input.contactEmail ?? null,
        input.contactPhone ?? null,
        input.address ? JSON.stringify(input.address) : null,
        input.billingInfo ? JSON.stringify(input.billingInfo) : null,
        input.contractType ?? null,
        input.notes ?? null,
        userId,
      ],
    );
    return result.rows[0];
  });

  await logAudit({
    userId,
    action: "CREATE",
    entityType: "customer",
    entityId: row.id,
  });

  return rowToCustomer(row);
}

export async function updateCustomer(
  id: string,
  input: Partial<{
    name: string;
    type: string;
    contactName: string;
    contactEmail: string;
    contactPhone: string;
    address: Record<string, unknown>;
    billingInfo: Record<string, unknown>;
    contractType: string;
    notes: string;
    isActive: boolean;
  }>,
  userId: string,
): Promise<Customer> {
  // deno-lint-ignore no-explicit-any
  const existing = await queryOne<any>`
    SELECT * FROM customers WHERE id = ${id} AND deleted_at IS NULL
  `;
  if (!existing) throw new NotFoundError("Customer", id);

  const fields: string[] = ["updated_by = $1", "updated_at = now()"];
  const args: unknown[] = [userId];
  let idx = 2;

  if (input.name !== undefined) {
    fields.push(`name = $${idx++}`);
    args.push(input.name);
  }
  if (input.type !== undefined) {
    fields.push(`type = $${idx++}`);
    args.push(input.type);
  }
  if (input.contactName !== undefined) {
    fields.push(`contact_name = $${idx++}`);
    args.push(input.contactName);
  }
  if (input.contactEmail !== undefined) {
    fields.push(`contact_email = $${idx++}`);
    args.push(input.contactEmail);
  }
  if (input.contactPhone !== undefined) {
    fields.push(`contact_phone = $${idx++}`);
    args.push(input.contactPhone);
  }
  if (input.address !== undefined) {
    fields.push(`address = $${idx++}`);
    args.push(JSON.stringify(input.address));
  }
  if (input.billingInfo !== undefined) {
    fields.push(`billing_info = $${idx++}`);
    args.push(JSON.stringify(input.billingInfo));
  }
  if (input.contractType !== undefined) {
    fields.push(`contract_type = $${idx++}`);
    args.push(input.contractType);
  }
  if (input.notes !== undefined) {
    fields.push(`notes = $${idx++}`);
    args.push(input.notes);
  }
  if (input.isActive !== undefined) {
    fields.push(`is_active = $${idx++}`);
    args.push(input.isActive);
  }

  args.push(id);
  // deno-lint-ignore no-explicit-any
  const row = await queryOne<any>(
    `UPDATE customers SET ${fields.join(", ")} WHERE id = $${idx} RETURNING *`,
    ...args,
  );

  await logAudit({
    userId,
    action: "UPDATE",
    entityType: "customer",
    entityId: id,
  });

  return rowToCustomer(row!);
}

export async function deleteCustomer(
  id: string,
  userId: string,
): Promise<void> {
  const existing =
    await queryOne`SELECT id FROM customers WHERE id = ${id} AND deleted_at IS NULL`;
  if (!existing) throw new NotFoundError("Customer", id);

  await execute`UPDATE customers SET deleted_at = now(), updated_by = ${userId} WHERE id = ${id}`;
  await logAudit({
    userId,
    action: "DELETE",
    entityType: "customer",
    entityId: id,
  });
}
