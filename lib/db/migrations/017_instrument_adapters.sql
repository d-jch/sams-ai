CREATE TABLE instrument_adapters (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    adapter_code        VARCHAR(64) NOT NULL UNIQUE,
    name                VARCHAR(128) NOT NULL,
    adapter_type        VARCHAR(32) NOT NULL,
    service_generation  VARCHAR(32),
    vendor              VARCHAR(64),
    model               VARCHAR(64),
    auth_mode           VARCHAR(32) NOT NULL DEFAULT 'internal_session',
    status              VARCHAR(32) NOT NULL DEFAULT 'active',
    last_heartbeat_at   TIMESTAMPTZ,
    config              JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (adapter_type IN ('file_watcher', 'api_push', 'manual_upload', 'robot')),
    CHECK (status IN ('active', 'inactive', 'maintenance', 'error'))
);

CREATE TABLE instrument_events (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    adapter_id           UUID NOT NULL REFERENCES instrument_adapters(id),
    adapter_event_id     VARCHAR(128) NOT NULL,
    instrument_run_id    UUID,
    event_type           VARCHAR(64) NOT NULL,
    event_time           TIMESTAMPTZ NOT NULL DEFAULT now(),
    received_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    payload              JSONB NOT NULL DEFAULT '{}'::jsonb,
    signature_valid      BOOLEAN NOT NULL DEFAULT true,
    processing_status    VARCHAR(32) NOT NULL DEFAULT 'pending',
    error_message        TEXT,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (adapter_id, adapter_event_id),
    CHECK (processing_status IN ('pending', 'queued', 'processed', 'failed', 'ignored'))
);

CREATE TABLE automation_jobs (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_type             VARCHAR(64) NOT NULL,
    status               VARCHAR(32) NOT NULL DEFAULT 'queued',
    priority             VARCHAR(16) NOT NULL DEFAULT 'normal',
    lab_task_id          UUID REFERENCES lab_tasks(id),
    instrument_event_id  UUID REFERENCES instrument_events(id),
    attempt_count        INTEGER NOT NULL DEFAULT 0,
    max_attempts         INTEGER NOT NULL DEFAULT 3,
    idempotency_key      VARCHAR(160) NOT NULL UNIQUE,
    input_payload        JSONB NOT NULL DEFAULT '{}'::jsonb,
    output_payload       JSONB NOT NULL DEFAULT '{}'::jsonb,
    next_run_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    locked_at            TIMESTAMPTZ,
    locked_by            VARCHAR(128),
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (status IN ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
    CHECK (priority IN ('low', 'normal', 'high', 'urgent'))
);

CREATE INDEX idx_instrument_adapters_status ON instrument_adapters(status);
CREATE INDEX idx_instrument_events_adapter_received ON instrument_events(adapter_id, received_at DESC);
CREATE INDEX idx_instrument_events_processing_status ON instrument_events(processing_status);
CREATE INDEX idx_automation_jobs_status_next_run ON automation_jobs(status, next_run_at);

INSERT INTO instrument_adapters (
    adapter_code, name, adapter_type, service_generation, vendor, model, config
) VALUES
    (
      'sanger_file_watcher',
      'Sanger 结果文件监听器',
      'file_watcher',
      'sanger',
      'generic',
      'filesystem',
      '{"watches":["ab1","seq","fasta"],"createsJobType":"ingest_result_file"}'::jsonb
    ),
    (
      'ngs_run_push',
      'NGS Run 状态推送适配器',
      'api_push',
      'ngs',
      'generic',
      'sequencer_api',
      '{"events":["run.started","run.completed","result.detected"],"createsJobType":"ingest_run_result"}'::jsonb
    )
ON CONFLICT (adapter_code) DO UPDATE SET
    name = EXCLUDED.name,
    adapter_type = EXCLUDED.adapter_type,
    service_generation = EXCLUDED.service_generation,
    vendor = EXCLUDED.vendor,
    model = EXCLUDED.model,
    config = EXCLUDED.config,
    updated_at = now();

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT value)
  FROM jsonb_array_elements_text(permissions::jsonb || '["equipment:*"]'::jsonb) AS value
)::jsonb
WHERE name IN ('admin', 'lab_manager');

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT value)
  FROM jsonb_array_elements_text(permissions::jsonb || '["equipment:read","equipment:update"]'::jsonb) AS value
)::jsonb
WHERE name = 'technician';

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT value)
  FROM jsonb_array_elements_text(permissions::jsonb || '["equipment:read"]'::jsonb) AS value
)::jsonb
WHERE name = 'analyst';
