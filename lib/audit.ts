import { execute } from "./db/query.ts";

export async function logAudit(params: {
  userId?: string;
  action: string;
  entityType: string;
  entityId: string;
  changes?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}): Promise<void> {
  await execute`
    INSERT INTO audit_log (user_id, action, entity_type, entity_id, changes, ip_address, user_agent)
    VALUES (${
    params.userId ?? null
  }, ${params.action}, ${params.entityType}, ${params.entityId},
            ${params.changes ? JSON.stringify(params.changes) : null},
            ${params.ipAddress ?? null}, ${params.userAgent ?? null})
  `;
}
