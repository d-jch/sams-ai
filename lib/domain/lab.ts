import { query, queryOne } from "../db/query.ts";

export interface WorkQueueSummary {
  id: string;
  queueCode: string;
  nameZh: string;
  description: string | null;
  defaultRole: string | null;
  sortOrder: number;
  pendingCount: number;
  blockedCount: number;
  overdueCount: number;
}

export interface LabTask {
  id: string;
  taskCode: string;
  queueId: string;
  queueCode: string;
  queueNameZh: string;
  orderId: string | null;
  orderCode: string | null;
  orderItemId: string | null;
  sampleId: string | null;
  taskType: string;
  status: string;
  priority: string;
  dueAt: string | null;
  inputPayload: Record<string, unknown>;
  createdAt: string;
}

// deno-lint-ignore no-explicit-any
function rowToQueueSummary(row: any): WorkQueueSummary {
  return {
    id: row.id,
    queueCode: row.queue_code,
    nameZh: row.name_zh,
    description: row.description,
    defaultRole: row.default_role,
    sortOrder: row.sort_order,
    pendingCount: Number(row.pending_count ?? 0),
    blockedCount: Number(row.blocked_count ?? 0),
    overdueCount: Number(row.overdue_count ?? 0),
  };
}

// deno-lint-ignore no-explicit-any
function rowToLabTask(row: any): LabTask {
  return {
    id: row.id,
    taskCode: row.task_code,
    queueId: row.queue_id,
    queueCode: row.queue_code,
    queueNameZh: row.queue_name_zh,
    orderId: row.order_id,
    orderCode: row.order_code,
    orderItemId: row.order_item_id,
    sampleId: row.sample_id,
    taskType: row.task_type,
    status: row.status,
    priority: row.priority,
    dueAt: row.due_at,
    inputPayload: row.input_payload ?? {},
    createdAt: row.created_at,
  };
}

export async function listWorkQueues(): Promise<WorkQueueSummary[]> {
  const rows = await query<Record<string, unknown>>`
    SELECT
      wq.*,
      COUNT(lt.id) FILTER (WHERE lt.status IN ('pending', 'assigned', 'in_progress'))::int AS pending_count,
      COUNT(lt.id) FILTER (WHERE lt.status = 'blocked')::int AS blocked_count,
      COUNT(lt.id) FILTER (
        WHERE lt.status NOT IN ('completed', 'cancelled')
          AND lt.due_at IS NOT NULL
          AND lt.due_at < now()
      )::int AS overdue_count
    FROM work_queues wq
    LEFT JOIN lab_tasks lt ON lt.queue_id = wq.id
    WHERE wq.is_active = true
    GROUP BY wq.id
    ORDER BY wq.sort_order, wq.name_zh
  `;
  return rows.map(rowToQueueSummary);
}

export async function listLabTasks(
  filter: { queueCode?: string; status?: string } = {},
): Promise<LabTask[]> {
  const conditions = ["wq.is_active = true"];
  const args: unknown[] = [];
  let idx = 1;

  if (filter.queueCode) {
    conditions.push(`wq.queue_code = $${idx++}`);
    args.push(filter.queueCode);
  }
  if (filter.status) {
    conditions.push(`lt.status = $${idx++}`);
    args.push(filter.status);
  } else {
    conditions.push("lt.status NOT IN ('completed', 'cancelled')");
  }

  const rows = await query<Record<string, unknown>>(
    `SELECT
       lt.*,
       wq.queue_code,
       wq.name_zh AS queue_name_zh,
       o.order_code
     FROM lab_tasks lt
     JOIN work_queues wq ON wq.id = lt.queue_id
     LEFT JOIN orders o ON o.id = lt.order_id
     WHERE ${conditions.join(" AND ")}
     ORDER BY lt.due_at NULLS LAST, lt.created_at DESC
     LIMIT 100`,
    ...args,
  );
  return rows.map(rowToLabTask);
}

export async function createLabTask(input: {
  queueCode: string;
  orderId?: string;
  orderItemId?: string;
  sampleId?: string;
  taskType: string;
  priority?: "low" | "normal" | "high" | "urgent";
  dueAt?: string | null;
  inputPayload?: Record<string, unknown>;
}): Promise<LabTask> {
  const queue = await queryOne<
    { id: string; queue_code: string; name_zh: string }
  >`
    SELECT id, queue_code, name_zh
    FROM work_queues
    WHERE queue_code = ${input.queueCode} AND is_active = true
  `;
  if (!queue) {
    throw new Error(`Work queue not found: ${input.queueCode}`);
  }

  const taskCode = await queryOne<{ code: string }>`
    SELECT 'TASK-' || TO_CHAR(now(), 'YYYYMMDD') || '-' || LPAD(nextval('lab_task_code_seq')::text, 5, '0') AS code
  `;

  const row = await queryOne<Record<string, unknown>>`
    INSERT INTO lab_tasks (
      task_code, queue_id, order_id, order_item_id, sample_id,
      task_type, priority, due_at, input_payload
    )
    VALUES (
      ${taskCode!.code}, ${queue.id}, ${input.orderId ?? null},
      ${input.orderItemId ?? null}, ${input.sampleId ?? null},
      ${input.taskType}, ${input.priority ?? "normal"}, ${input.dueAt ?? null},
      ${JSON.stringify(input.inputPayload ?? {})}::jsonb
    )
    RETURNING
      lab_tasks.*,
      ${queue.queue_code} AS queue_code,
      ${queue.name_zh} AS queue_name_zh,
      NULL::text AS order_code
  `;
  return rowToLabTask(row!);
}
