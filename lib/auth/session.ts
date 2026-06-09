import { execute, queryOne } from "../db/query.ts";
import type { Session, User } from "../../utils.ts";

export async function createSession(
  userId: string,
  ipAddress?: string,
  userAgent?: string,
): Promise<Session> {
  const result = await queryOne<{ id: string }>`
    INSERT INTO sessions (user_id, expires_at, ip_address, user_agent)
    VALUES (${userId}, now() + interval '8 hours', ${ipAddress ?? null}, ${
    userAgent ?? null
  })
    RETURNING id
  `;
  if (!result) throw new Error("Failed to create session");

  const user = await getUserById(userId);
  if (!user) throw new Error("User not found");

  return {
    id: result.id,
    user,
    expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000),
  };
}

export async function getSession(sessionId: string): Promise<Session | null> {
  const row = await queryOne<{
    session_id: string;
    expires_at: string;
    user_id: string;
    username: string;
    email: string;
    display_name: string;
  }>`
    SELECT s.id as session_id, s.expires_at, u.id as user_id, u.username, u.email, u.display_name
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.id = ${sessionId} AND s.expires_at > now() AND u.is_active = true AND u.deleted_at IS NULL
  `;
  if (!row) return null;

  const permissions = await getUserPermissions(row.user_id);

  return {
    id: row.session_id,
    user: {
      id: row.user_id,
      username: row.username,
      email: row.email,
      displayName: row.display_name,
      permissions,
    },
    expiresAt: new Date(row.expires_at),
  };
}

export async function deleteSession(sessionId: string): Promise<void> {
  await execute`DELETE FROM sessions WHERE id = ${sessionId}`;
}

export async function cleanExpiredSessions(): Promise<void> {
  await execute`DELETE FROM sessions WHERE expires_at < now()`;
}

async function getUserById(userId: string): Promise<User | null> {
  const row = await queryOne<{
    id: string;
    username: string;
    email: string;
    display_name: string;
  }>`
    SELECT id, username, email, display_name FROM users
    WHERE id = ${userId} AND is_active = true AND deleted_at IS NULL
  `;
  if (!row) return null;

  const permissions = await getUserPermissions(userId);

  return {
    id: row.id,
    username: row.username,
    email: row.email,
    displayName: row.display_name,
    permissions,
  };
}

async function getUserPermissions(userId: string): Promise<string[]> {
  const rows = await queryOne<{ permissions: unknown }>`
    SELECT COALESCE(jsonb_agg(DISTINCT perm), '[]'::jsonb) as permissions
    FROM user_roles ur
    JOIN roles r ON r.id = ur.role_id,
    jsonb_array_elements_text(r.permissions) AS perm
    WHERE ur.user_id = ${userId}
  `;
  if (!rows) return [];
  const perms = rows.permissions;
  if (Array.isArray(perms)) return perms as string[];
  if (typeof perms === "string") {
    try {
      return JSON.parse(perms);
    } catch {
      return [];
    }
  }
  return [];
}
