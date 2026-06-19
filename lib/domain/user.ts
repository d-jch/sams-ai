import { execute, query, queryOne } from "../db/query.ts";
import { withTransaction } from "../db/transaction.ts";
import { paginatedResult, paginateParams } from "../pagination.ts";
import { NotFoundError, ValidationError } from "../errors.ts";
import { logAudit } from "../audit.ts";
import { hashPassword } from "../auth/password.ts";
import type { PaginatedResult } from "./types.ts";

export type UserSummary = {
  id: string;
  username: string;
  email: string;
  displayName: string;
  isActive: boolean;
  isDeleted: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  roles: string[];
};

export type UserDetail = UserSummary & {
  updatedAt: string;
};

export type UserFilter = {
  page?: number;
  limit?: number;
  q?: string;
  isActive?: boolean;
  showDeleted?: boolean;
};

// deno-lint-ignore no-explicit-any
function rowToUser(row: any, roles: string[] = []): UserSummary {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    displayName: row.display_name,
    isActive: row.is_active,
    isDeleted: row.deleted_at != null,
    lastLoginAt: row.last_login_at ?? null,
    createdAt: row.created_at,
    roles,
  };
}

async function getUserRoles(userId: string): Promise<string[]> {
  const rows = await query<{ name: string }>`
    SELECT r.name FROM user_roles ur
    JOIN roles r ON r.id = ur.role_id
    WHERE ur.user_id = ${userId}
    ORDER BY r.name
  `;
  return rows.map((r) => r.name);
}

export async function listUsers(
  filter: UserFilter,
): Promise<PaginatedResult<UserSummary>> {
  const { page, limit, offset } = paginateParams(
    String(filter.page),
    String(filter.limit),
  );

  const conditions: string[] = [];
  const args: unknown[] = [];
  let idx = 1;

  if (filter.showDeleted) {
    conditions.push("u.deleted_at IS NOT NULL");
  } else {
    conditions.push("u.deleted_at IS NULL");
  }

  if (filter.isActive !== undefined) {
    conditions.push(`u.is_active = $${idx++}`);
    args.push(filter.isActive);
  }
  if (filter.q) {
    conditions.push(
      `(u.username ILIKE $${idx} OR u.email ILIKE $${idx} OR u.display_name ILIKE $${idx})`,
    );
    args.push(`%${filter.q}%`);
    idx++;
  }

  const where = conditions.join(" AND ");

  const countResult = await queryOne<{ count: string }>(
    `SELECT count(*)::text as count FROM users u WHERE ${where}`,
    ...args,
  );
  const total = parseInt(countResult?.count ?? "0");

  // deno-lint-ignore no-explicit-any
  const rows = await query<any>(
    `SELECT u.* FROM users u WHERE ${where} ORDER BY u.created_at DESC LIMIT $${idx++} OFFSET $${idx}`,
    ...args,
    limit,
    offset,
  );

  const users = await Promise.all(
    // deno-lint-ignore no-explicit-any
    rows.map(async (row: any) => {
      const roles = await getUserRoles(row.id);
      return rowToUser(row, roles);
    }),
  );

  return paginatedResult(users, total, page, limit);
}

export async function getUserById(
  id: string,
  includeDeleted = false,
): Promise<UserDetail> {
  // deno-lint-ignore no-explicit-any
  const row = await queryOne<any>`
    SELECT * FROM users WHERE id = ${id}
      ${includeDeleted ? query`` : query`AND deleted_at IS NULL`}
  `;
  if (!row) throw new NotFoundError("User", id);

  const roles = await getUserRoles(id);
  return { ...rowToUser(row, roles), updatedAt: row.updated_at };
}

export async function createUser(
  input: {
    username: string;
    email: string;
    password: string;
    displayName: string;
    role: string;
  },
  userId: string,
): Promise<UserSummary> {
  if (!input.username.trim()) {
    throw new ValidationError("用户名不能为空");
  }
  if (!input.email.trim()) {
    throw new ValidationError("邮箱不能为空");
  }
  if (!input.password || input.password.length < 8) {
    throw new ValidationError("密码至少 8 个字符");
  }
  if (!input.role) {
    throw new ValidationError("必须选择角色");
  }

  // Check uniqueness
  const existingUsername = await queryOne<{ id: string }>`
    SELECT id FROM users WHERE username = ${input.username.trim()} AND deleted_at IS NULL
  `;
  if (existingUsername) {
    throw new ValidationError("用户名已被使用");
  }

  const existingEmail = await queryOne<{ id: string }>`
    SELECT id FROM users WHERE email = ${input.email.trim()} AND deleted_at IS NULL
  `;
  if (existingEmail) {
    throw new ValidationError("邮箱已被使用");
  }

  // Verify role exists
  const roleRow = await queryOne<{ id: string }>`
    SELECT id FROM roles WHERE name = ${input.role}
  `;
  if (!roleRow) {
    throw new ValidationError("指定的角色不存在");
  }

  const passwordHash = await hashPassword(input.password);

  const row = await withTransaction(async (client) => {
    // deno-lint-ignore no-explicit-any
    const result = await client.queryObject<any>(
      `INSERT INTO users (username, email, password_hash, display_name, is_active, created_by, updated_by)
       VALUES ($1, $2, $3, $4, true, $5, $5)
       RETURNING *`,
      [
        input.username.trim(),
        input.email.trim(),
        passwordHash,
        input.displayName.trim() || input.username.trim(),
        userId,
      ],
    );
    const newUser = result.rows[0];

    await client.queryObject(
      `INSERT INTO user_roles (user_id, role_id, assigned_by)
       VALUES ($1, $2, $3)`,
      [newUser.id, roleRow.id, userId],
    );

    return newUser;
  });

  await logAudit({
    userId,
    action: "CREATE",
    entityType: "user",
    entityId: row.id,
  });

  return rowToUser(row, [input.role]);
}

export async function updateUser(
  id: string,
  input: Partial<{
    email: string;
    displayName: string;
    password: string;
    role: string;
  }>,
  userId: string,
): Promise<UserDetail> {
  // deno-lint-ignore no-explicit-any
  const existing = await queryOne<any>`
    SELECT * FROM users WHERE id = ${id} AND deleted_at IS NULL
  `;
  if (!existing) throw new NotFoundError("User", id);

  if (input.email !== undefined) {
    const dup = await queryOne<{ id: string }>`
      SELECT id FROM users WHERE email = ${input.email.trim()} AND id != ${id} AND deleted_at IS NULL
    `;
    if (dup) throw new ValidationError("邮箱已被使用");
  }

  if (input.password !== undefined && input.password.length > 0) {
    if (input.password.length < 8) {
      throw new ValidationError("密码至少 8 个字符");
    }
  }

  const fields: string[] = ["updated_by = $1", "updated_at = now()"];
  const args: unknown[] = [userId];
  let idx = 2;

  if (input.email !== undefined) {
    fields.push(`email = $${idx++}`);
    args.push(input.email.trim());
  }
  if (input.displayName !== undefined) {
    fields.push(`display_name = $${idx++}`);
    args.push(input.displayName.trim());
  }
  if (input.password !== undefined && input.password.length > 0) {
    fields.push(`password_hash = $${idx++}`);
    args.push(await hashPassword(input.password));
  }

  args.push(id);
  // deno-lint-ignore no-explicit-any
  const row = await queryOne<any>(
    `UPDATE users SET ${fields.join(", ")} WHERE id = $${idx} RETURNING *`,
    ...args,
  );

  // Update role if specified
  if (input.role !== undefined) {
    const roleRow = await queryOne<{ id: string }>`
      SELECT id FROM roles WHERE name = ${input.role}
    `;
    if (!roleRow) throw new ValidationError("指定的角色不存在");

    await withTransaction(async (client) => {
      await client.queryObject(
        "DELETE FROM user_roles WHERE user_id = $1",
        [id],
      );
      await client.queryObject(
        "INSERT INTO user_roles (user_id, role_id, assigned_by) VALUES ($1, $2, $3)",
        [id, roleRow.id, userId],
      );
    });
  }

  await logAudit({
    userId,
    action: "UPDATE",
    entityType: "user",
    entityId: id,
  });

  const roles = await getUserRoles(id);
  return { ...rowToUser(row!, roles), updatedAt: row!.updated_at };
}

export async function toggleUserActive(
  id: string,
  isActive: boolean,
  userId: string,
): Promise<void> {
  // deno-lint-ignore no-explicit-any
  const existing = await queryOne<any>`
    SELECT * FROM users WHERE id = ${id} AND deleted_at IS NULL
  `;
  if (!existing) throw new NotFoundError("User", id);

  if (existing.id === userId) {
    throw new ValidationError("不能禁用自己的账号");
  }

  await queryOne`
    UPDATE users SET is_active = ${isActive}, updated_by = ${userId}, updated_at = now() WHERE id = ${id} RETURNING id
  `;

  await logAudit({
    userId,
    action: isActive ? "ENABLE" : "DISABLE",
    entityType: "user",
    entityId: id,
  });
}

export async function deleteUser(id: string, userId: string): Promise<void> {
  // deno-lint-ignore no-explicit-any
  const existing = await queryOne<any>`
    SELECT * FROM users WHERE id = ${id} AND deleted_at IS NULL
  `;
  if (!existing) throw new NotFoundError("User", id);

  if (existing.id === userId) {
    throw new ValidationError("不能删除自己的账号");
  }

  await execute`
    UPDATE users SET deleted_at = now(), updated_by = ${userId} WHERE id = ${id}
  `;

  await execute`DELETE FROM sessions WHERE user_id = ${id}`;

  await logAudit({
    userId,
    action: "DELETE",
    entityType: "user",
    entityId: id,
  });
}

export async function restoreUser(id: string, userId: string): Promise<void> {
  // deno-lint-ignore no-explicit-any
  const existing = await queryOne<any>`
    SELECT * FROM users WHERE id = ${id} AND deleted_at IS NOT NULL
  `;
  if (!existing) throw new NotFoundError("User", id);

  await execute`
    UPDATE users SET deleted_at = NULL, updated_by = ${userId}, updated_at = now() WHERE id = ${id}
  `;

  await logAudit({
    userId,
    action: "RESTORE",
    entityType: "user",
    entityId: id,
  });
}

export async function getAllRoles(): Promise<
  { name: string; description: string }[]
> {
  return await query<{ name: string; description: string }>`
    SELECT name, description FROM roles ORDER BY name
  `;
}
