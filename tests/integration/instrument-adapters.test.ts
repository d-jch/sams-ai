import { query, queryOne } from "../../lib/db/query.ts";
import {
  claimNextAutomationJob,
  completeAutomationJob,
  failAutomationJob,
  getInstrumentAdapterByCode,
  recordAdapterHeartbeat,
  recordInstrumentEvent,
  recoverExpiredAutomationJobs,
} from "../../lib/domain/automation.ts";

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

async function createTestAutomationJob(input: {
  jobType: string;
  status?: "queued" | "running";
  workerId?: string | null;
  attemptCount?: number;
  maxAttempts?: number;
}) {
  return await queryOne<{ id: string }>`
    INSERT INTO automation_jobs (
      job_type, status, priority, attempt_count, max_attempts,
      idempotency_key, input_payload, locked_at, locked_by
    )
    VALUES (
      ${input.jobType},
      ${input.status ?? "queued"},
      'normal',
      ${input.attemptCount ?? 0},
      ${input.maxAttempts ?? 3},
      ${`test:${input.jobType}:${crypto.randomUUID()}`},
      '{}'::jsonb,
      ${input.status === "running" ? new Date().toISOString() : null},
      ${input.workerId ?? null}
    )
    RETURNING id
  `;
}

Deno.test("instrument adapter heartbeat updates adapter status", async () => {
  const before = await getInstrumentAdapterByCode("sanger_file_watcher");
  assertEquals(before.adapterType, "file_watcher");

  const adapter = await recordAdapterHeartbeat("sanger_file_watcher");

  assertEquals(adapter.adapterCode, "sanger_file_watcher");
  assert(adapter.lastHeartbeatAt, "heartbeat timestamp should be set");
});

Deno.test("instrument event recording is idempotent and creates automation job", async () => {
  const adapter = await getInstrumentAdapterByCode("sanger_file_watcher");
  const adapterEventId = `test-file-${crypto.randomUUID()}`;

  try {
    const first = await recordInstrumentEvent({
      adapterCode: adapter.adapterCode,
      adapterEventId,
      eventType: "file.detected",
      payload: {
        path: `/tmp/${adapterEventId}.ab1`,
        checksumSha256: "test-checksum",
      },
    });
    const second = await recordInstrumentEvent({
      adapterCode: adapter.adapterCode,
      adapterEventId,
      eventType: "file.detected",
      payload: { path: "/tmp/duplicate.ab1" },
    });

    assertEquals(second.event.id, first.event.id);
    assert(first.automationJob, "automation job should be created");
    assertEquals(first.automationJob.jobType, "ingest_result_file");

    const count = await queryOne<{ count: string }>`
      SELECT COUNT(*)::text AS count
      FROM instrument_events
      WHERE adapter_id = ${adapter.id}
        AND adapter_event_id = ${adapterEventId}
    `;
    assertEquals(count?.count, "1");
  } finally {
    await query`
      DELETE FROM automation_jobs
      WHERE instrument_event_id IN (
        SELECT id FROM instrument_events
        WHERE adapter_id = ${adapter.id}
          AND adapter_event_id = ${adapterEventId}
      )
    `;
    await query`
      DELETE FROM instrument_events
      WHERE adapter_id = ${adapter.id}
        AND adapter_event_id = ${adapterEventId}
    `;
  }
});

Deno.test("automation worker can claim, complete, and retry jobs", async () => {
  const adapter = await getInstrumentAdapterByCode("sanger_file_watcher");
  const completeEventId = `test-complete-${crypto.randomUUID()}`;
  const retryEventId = `test-retry-${crypto.randomUUID()}`;
  const workerId = `worker-${crypto.randomUUID()}`;

  try {
    const completeSource = await recordInstrumentEvent({
      adapterCode: adapter.adapterCode,
      adapterEventId: completeEventId,
      eventType: "file.detected",
      payload: { path: `/tmp/${completeEventId}.ab1` },
    });
    assert(completeSource.automationJob, "complete job should be created");

    const claimed = await claimNextAutomationJob({
      workerId,
      jobTypes: ["ingest_result_file"],
    });
    assert(claimed, "job should be claimed");
    assertEquals(claimed.status, "running");
    assertEquals(claimed.lockedBy, workerId);
    assertEquals(claimed.attemptCount, 1);

    const completed = await completeAutomationJob({
      jobId: claimed.id,
      workerId,
      outputPayload: { resultFileId: "result-test" },
    });
    assertEquals(completed.status, "succeeded");
    assertEquals(completed.lockedBy, null);
    assertEquals(completed.outputPayload.resultFileId, "result-test");

    const retrySource = await recordInstrumentEvent({
      adapterCode: adapter.adapterCode,
      adapterEventId: retryEventId,
      eventType: "file.detected",
      payload: { path: `/tmp/${retryEventId}.ab1` },
    });
    assert(retrySource.automationJob, "retry job should be created");

    const retryClaim = await claimNextAutomationJob({
      workerId,
      jobTypes: ["ingest_result_file"],
    });
    assert(retryClaim, "retry job should be claimed");

    const failedForRetry = await failAutomationJob({
      jobId: retryClaim.id,
      workerId,
      errorMessage: "temporary storage failure",
    });
    assertEquals(failedForRetry.status, "queued");
    assertEquals(
      failedForRetry.outputPayload.errorMessage,
      "temporary storage failure",
    );
    assertEquals(failedForRetry.lockedBy, null);
  } finally {
    await query`
      DELETE FROM automation_jobs
      WHERE instrument_event_id IN (
        SELECT id FROM instrument_events
        WHERE adapter_id = ${adapter.id}
          AND adapter_event_id IN (${completeEventId}, ${retryEventId})
      )
    `;
    await query`
      DELETE FROM instrument_events
      WHERE adapter_id = ${adapter.id}
        AND adapter_event_id IN (${completeEventId}, ${retryEventId})
    `;
  }
});

Deno.test("automation claim prevents two workers from taking the same job", async () => {
  const jobType = `test_concurrent_${crypto.randomUUID().replaceAll("-", "_")}`;
  const job = await createTestAutomationJob({ jobType });
  assert(job, "test job should be created");

  try {
    const [first, second] = await Promise.all([
      claimNextAutomationJob({ workerId: "worker-a", jobTypes: [jobType] }),
      claimNextAutomationJob({ workerId: "worker-b", jobTypes: [jobType] }),
    ]);

    const claimed = [first, second].filter(Boolean);
    assertEquals(claimed.length, 1);
    assertEquals(claimed[0]!.id, job.id);
  } finally {
    await query`DELETE FROM automation_jobs WHERE id = ${job.id}`;
  }
});

Deno.test("automation fail marks job failed after max attempts", async () => {
  const jobType = `test_exhaust_${crypto.randomUUID().replaceAll("-", "_")}`;
  const workerId = "worker-exhaust";
  const job = await createTestAutomationJob({
    jobType,
    status: "running",
    workerId,
    attemptCount: 3,
    maxAttempts: 3,
  });
  assert(job, "test job should be created");

  try {
    const failed = await failAutomationJob({
      jobId: job.id,
      workerId,
      errorMessage: "permanent parser failure",
    });

    assertEquals(failed.status, "failed");
    assertEquals(failed.lockedBy, null);
    assertEquals(failed.outputPayload.errorMessage, "permanent parser failure");
  } finally {
    await query`DELETE FROM automation_jobs WHERE id = ${job.id}`;
  }
});

Deno.test("automation claim recovers expired running job locks", async () => {
  const jobType = `test_recover_${crypto.randomUUID().replaceAll("-", "_")}`;
  const staleWorkerId = "worker-stale";
  const freshWorkerId = "worker-fresh";
  const job = await createTestAutomationJob({
    jobType,
    status: "running",
    workerId: staleWorkerId,
    attemptCount: 1,
    maxAttempts: 3,
  });
  assert(job, "test job should be created");

  try {
    await query`
      UPDATE automation_jobs
      SET locked_at = now() - interval '30 minutes'
      WHERE id = ${job.id}
    `;

    const recovered = await recoverExpiredAutomationJobs(10);
    assertEquals(recovered, 1);

    const claimed = await claimNextAutomationJob({
      workerId: freshWorkerId,
      jobTypes: [jobType],
    });
    assert(claimed, "recovered job should be claimable");
    assertEquals(claimed.id, job.id);
    assertEquals(claimed.lockedBy, freshWorkerId);
    assertEquals(claimed.attemptCount, 2);
  } finally {
    await query`DELETE FROM automation_jobs WHERE id = ${job.id}`;
  }
});
