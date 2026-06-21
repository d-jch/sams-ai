import { query, queryOne } from "../db/query.ts";
import { ConflictError, NotFoundError, ValidationError } from "../errors.ts";

export interface InstrumentAdapter {
  id: string;
  adapterCode: string;
  name: string;
  adapterType: string;
  serviceGeneration: string | null;
  vendor: string | null;
  model: string | null;
  authMode: string;
  status: string;
  lastHeartbeatAt: string | null;
  config: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface InstrumentEvent {
  id: string;
  adapterId: string;
  adapterCode: string;
  adapterEventId: string;
  instrumentRunId: string | null;
  eventType: string;
  eventTime: string;
  receivedAt: string;
  payload: Record<string, unknown>;
  signatureValid: boolean;
  processingStatus: string;
  errorMessage: string | null;
}

export interface AutomationJob {
  id: string;
  jobType: string;
  status: string;
  priority: string;
  labTaskId: string | null;
  instrumentEventId: string | null;
  attemptCount: number;
  maxAttempts: number;
  idempotencyKey: string;
  inputPayload: Record<string, unknown>;
  outputPayload: Record<string, unknown>;
  nextRunAt: string;
  lockedAt: string | null;
  lockedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

// deno-lint-ignore no-explicit-any
function rowToInstrumentAdapter(row: any): InstrumentAdapter {
  return {
    id: row.id,
    adapterCode: row.adapter_code,
    name: row.name,
    adapterType: row.adapter_type,
    serviceGeneration: row.service_generation,
    vendor: row.vendor,
    model: row.model,
    authMode: row.auth_mode,
    status: row.status,
    lastHeartbeatAt: row.last_heartbeat_at,
    config: row.config ?? {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// deno-lint-ignore no-explicit-any
function rowToInstrumentEvent(row: any): InstrumentEvent {
  return {
    id: row.id,
    adapterId: row.adapter_id,
    adapterCode: row.adapter_code,
    adapterEventId: row.adapter_event_id,
    instrumentRunId: row.instrument_run_id,
    eventType: row.event_type,
    eventTime: row.event_time,
    receivedAt: row.received_at,
    payload: row.payload ?? {},
    signatureValid: row.signature_valid,
    processingStatus: row.processing_status,
    errorMessage: row.error_message,
  };
}

// deno-lint-ignore no-explicit-any
function rowToAutomationJob(row: any): AutomationJob {
  return {
    id: row.id,
    jobType: row.job_type,
    status: row.status,
    priority: row.priority,
    labTaskId: row.lab_task_id,
    instrumentEventId: row.instrument_event_id,
    attemptCount: Number(row.attempt_count ?? 0),
    maxAttempts: Number(row.max_attempts ?? 0),
    idempotencyKey: row.idempotency_key,
    inputPayload: row.input_payload ?? {},
    outputPayload: row.output_payload ?? {},
    nextRunAt: row.next_run_at,
    lockedAt: row.locked_at,
    lockedBy: row.locked_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listInstrumentAdapters(): Promise<InstrumentAdapter[]> {
  const rows = await query<Record<string, unknown>>`
    SELECT *
    FROM instrument_adapters
    ORDER BY service_generation NULLS LAST, adapter_code
  `;
  return rows.map(rowToInstrumentAdapter);
}

export async function listRecentInstrumentEvents(
  limit = 25,
): Promise<InstrumentEvent[]> {
  const boundedLimit = Math.max(1, Math.min(limit, 100));
  const rows = await query<Record<string, unknown>>`
    SELECT ie.*, ia.adapter_code
    FROM instrument_events ie
    JOIN instrument_adapters ia ON ia.id = ie.adapter_id
    ORDER BY ie.received_at DESC
    LIMIT ${boundedLimit}
  `;
  return rows.map(rowToInstrumentEvent);
}

export async function listAutomationJobs(
  filter: { status?: string; limit?: number } = {},
): Promise<AutomationJob[]> {
  const boundedLimit = Math.max(1, Math.min(filter.limit ?? 25, 100));
  const rows = filter.status
    ? await query<Record<string, unknown>>`
      SELECT *
      FROM automation_jobs
      WHERE status = ${filter.status}
      ORDER BY
        CASE priority
          WHEN 'urgent' THEN 0
          WHEN 'high' THEN 1
          WHEN 'normal' THEN 2
          ELSE 3
        END,
        next_run_at,
        created_at
      LIMIT ${boundedLimit}
    `
    : await query<Record<string, unknown>>`
      SELECT *
      FROM automation_jobs
      ORDER BY created_at DESC
      LIMIT ${boundedLimit}
    `;
  return rows.map(rowToAutomationJob);
}

export async function getInstrumentAdapterByCode(
  adapterCode: string,
): Promise<InstrumentAdapter> {
  const row = await queryOne<Record<string, unknown>>`
    SELECT *
    FROM instrument_adapters
    WHERE adapter_code = ${adapterCode}
  `;
  if (!row) throw new NotFoundError("Instrument adapter", adapterCode);
  return rowToInstrumentAdapter(row);
}

export async function recordAdapterHeartbeat(
  adapterCode: string,
): Promise<InstrumentAdapter> {
  const row = await queryOne<Record<string, unknown>>`
    UPDATE instrument_adapters
    SET last_heartbeat_at = now(),
        status = CASE WHEN status = 'inactive' THEN 'active' ELSE status END,
        updated_at = now()
    WHERE adapter_code = ${adapterCode}
    RETURNING *
  `;
  if (!row) throw new NotFoundError("Instrument adapter", adapterCode);
  return rowToInstrumentAdapter(row);
}

export async function recordInstrumentEvent(input: {
  adapterCode: string;
  adapterEventId: string;
  eventType: string;
  eventTime?: string;
  instrumentRunId?: string | null;
  payload?: Record<string, unknown>;
  signatureValid?: boolean;
  processingStatus?: "pending" | "queued" | "processed" | "failed" | "ignored";
}): Promise<{ event: InstrumentEvent; automationJob: AutomationJob | null }> {
  if (!input.adapterEventId.trim()) {
    throw new ValidationError("adapterEventId is required");
  }
  if (!input.eventType.trim()) {
    throw new ValidationError("eventType is required");
  }

  const adapter = await queryOne<{ id: string; adapter_code: string }>`
    SELECT id, adapter_code
    FROM instrument_adapters
    WHERE adapter_code = ${input.adapterCode}
  `;
  if (!adapter) {
    throw new NotFoundError("Instrument adapter", input.adapterCode);
  }

  const eventRow = await queryOne<Record<string, unknown>>`
    INSERT INTO instrument_events (
      adapter_id, adapter_event_id, instrument_run_id, event_type, event_time,
      payload, signature_valid, processing_status
    )
    VALUES (
      ${adapter.id},
      ${input.adapterEventId},
      ${input.instrumentRunId ?? null},
      ${input.eventType},
      ${input.eventTime ?? new Date().toISOString()},
      ${JSON.stringify(input.payload ?? {})}::jsonb,
      ${input.signatureValid ?? true},
      ${input.processingStatus ?? "pending"}
    )
    ON CONFLICT (adapter_id, adapter_event_id) DO UPDATE SET
      received_at = instrument_events.received_at
    RETURNING *, ${adapter.adapter_code} AS adapter_code
  `;

  const event = rowToInstrumentEvent(eventRow!);
  const automationJob = await ensureAutomationJobForEvent(event);
  return { event, automationJob };
}

export async function claimNextAutomationJob(input: {
  workerId: string;
  jobTypes?: string[];
  lockTimeoutMinutes?: number;
}): Promise<AutomationJob | null> {
  const workerId = input.workerId.trim();
  if (!workerId) throw new ValidationError("workerId is required");

  await recoverExpiredAutomationJobs(input.lockTimeoutMinutes ?? 15);

  const jobTypes = input.jobTypes?.map((jobType) => jobType.trim()).filter(
    Boolean,
  );
  const rows = await query<Record<string, unknown>>(
    `UPDATE automation_jobs
     SET status = 'running',
         locked_at = now(),
         locked_by = $1,
         attempt_count = attempt_count + 1,
         updated_at = now()
     WHERE id = (
       SELECT id
       FROM automation_jobs
       WHERE status = 'queued'
         AND next_run_at <= now()
         AND ($2::text[] IS NULL OR job_type = ANY($2::text[]))
       ORDER BY
         CASE priority
           WHEN 'urgent' THEN 0
           WHEN 'high' THEN 1
           WHEN 'normal' THEN 2
           ELSE 3
         END,
         next_run_at,
         created_at
       FOR UPDATE SKIP LOCKED
       LIMIT 1
     )
     RETURNING *`,
    workerId,
    jobTypes?.length ? jobTypes : null,
  );

  return rows[0] ? rowToAutomationJob(rows[0]) : null;
}

export async function recoverExpiredAutomationJobs(
  lockTimeoutMinutes = 15,
): Promise<number> {
  const boundedMinutes = Math.max(1, Math.min(lockTimeoutMinutes, 24 * 60));
  const rows = await query<{ id: string }>`
    UPDATE automation_jobs
    SET status = 'queued',
        locked_at = NULL,
        locked_by = NULL,
        next_run_at = now(),
        output_payload = output_payload || ${
    JSON.stringify({
      recoveryReason: "worker_lock_timeout",
    })
  }::jsonb,
        updated_at = now()
    WHERE status = 'running'
      AND locked_at IS NOT NULL
      AND locked_at < now() - make_interval(mins => ${boundedMinutes})
      AND attempt_count < max_attempts
    RETURNING id
  `;
  return rows.length;
}

export async function completeAutomationJob(input: {
  jobId: string;
  workerId: string;
  outputPayload?: Record<string, unknown>;
}): Promise<AutomationJob> {
  const row = await queryOne<Record<string, unknown>>`
    UPDATE automation_jobs
    SET status = 'succeeded',
        output_payload = ${JSON.stringify(input.outputPayload ?? {})}::jsonb,
        locked_at = NULL,
        locked_by = NULL,
        updated_at = now()
    WHERE id = ${input.jobId}
      AND status = 'running'
      AND locked_by = ${input.workerId}
    RETURNING *
  `;
  if (!row) {
    throw new ConflictError("Automation job is not running for this worker");
  }
  return rowToAutomationJob(row);
}

export async function failAutomationJob(input: {
  jobId: string;
  workerId: string;
  errorMessage: string;
  outputPayload?: Record<string, unknown>;
}): Promise<AutomationJob> {
  const errorMessage = input.errorMessage.trim();
  if (!errorMessage) throw new ValidationError("errorMessage is required");

  const row = await queryOne<Record<string, unknown>>`
    UPDATE automation_jobs
    SET status = CASE
          WHEN attempt_count >= max_attempts THEN 'failed'
          ELSE 'queued'
        END,
        output_payload = ${
    JSON.stringify({
      ...(input.outputPayload ?? {}),
      errorMessage,
    })
  }::jsonb,
        next_run_at = CASE
          WHEN attempt_count >= max_attempts THEN next_run_at
          ELSE now() + make_interval(mins => LEAST(60, attempt_count * 5))
        END,
        locked_at = NULL,
        locked_by = NULL,
        updated_at = now()
    WHERE id = ${input.jobId}
      AND status = 'running'
      AND locked_by = ${input.workerId}
    RETURNING *
  `;
  if (!row) {
    throw new ConflictError("Automation job is not running for this worker");
  }
  return rowToAutomationJob(row);
}

async function ensureAutomationJobForEvent(
  event: InstrumentEvent,
): Promise<AutomationJob | null> {
  const jobType = inferJobType(event.eventType);
  if (!jobType) return null;

  const row = await queryOne<Record<string, unknown>>`
    INSERT INTO automation_jobs (
      job_type, priority, instrument_event_id, idempotency_key, input_payload
    )
    VALUES (
      ${jobType},
      ${event.eventType.includes("error") ? "high" : "normal"},
      ${event.id},
      ${`instrument-event:${event.id}:${jobType}`},
      ${
    JSON.stringify({
      adapterCode: event.adapterCode,
      adapterEventId: event.adapterEventId,
      eventType: event.eventType,
      payload: event.payload,
    })
  }::jsonb
    )
    ON CONFLICT (idempotency_key) DO UPDATE SET
      idempotency_key = automation_jobs.idempotency_key
    RETURNING *
  `;
  return rowToAutomationJob(row!);
}

function inferJobType(eventType: string): string | null {
  if (eventType === "result.detected" || eventType === "file.detected") {
    return "ingest_result_file";
  }
  if (eventType === "run.completed") return "ingest_run_result";
  if (eventType === "instrument.error") return "review_instrument_exception";
  return null;
}
