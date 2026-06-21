CREATE TABLE work_queues (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    queue_code    VARCHAR(64) NOT NULL UNIQUE,
    name_zh       VARCHAR(128) NOT NULL,
    description   TEXT,
    default_role  VARCHAR(64),
    sort_order    INTEGER NOT NULL DEFAULT 0,
    is_active     BOOLEAN NOT NULL DEFAULT true,
    metadata      JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE lab_tasks (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_code           VARCHAR(64) NOT NULL UNIQUE,
    queue_id            UUID NOT NULL REFERENCES work_queues(id),
    order_id            UUID REFERENCES orders(id),
    order_item_id       UUID REFERENCES order_items(id),
    sample_id           UUID REFERENCES samples(id),
    instrument_run_id   UUID,
    task_type           VARCHAR(64) NOT NULL,
    status              VARCHAR(32) NOT NULL DEFAULT 'pending',
    priority            VARCHAR(16) NOT NULL DEFAULT 'normal',
    assigned_to         UUID REFERENCES users(id),
    due_at              TIMESTAMPTZ,
    started_at          TIMESTAMPTZ,
    completed_at        TIMESTAMPTZ,
    input_payload       JSONB NOT NULL DEFAULT '{}'::jsonb,
    output_payload      JSONB NOT NULL DEFAULT '{}'::jsonb,
    blocked_reason      TEXT,
    metadata            JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (status IN ('pending', 'assigned', 'in_progress', 'blocked', 'completed', 'cancelled')),
    CHECK (priority IN ('low', 'normal', 'high', 'urgent'))
);

CREATE INDEX idx_lab_tasks_queue_status ON lab_tasks(queue_id, status);
CREATE INDEX idx_lab_tasks_order ON lab_tasks(order_id);
CREATE INDEX idx_lab_tasks_order_item ON lab_tasks(order_item_id);
CREATE INDEX idx_lab_tasks_due_at ON lab_tasks(due_at) WHERE status NOT IN ('completed', 'cancelled');

CREATE SEQUENCE lab_task_code_seq;

INSERT INTO work_queues (
    queue_code, name_zh, description, default_role, sort_order, metadata
) VALUES
    ('sample_receiving', '样品接收', '样品到达后的扫码、核对、拒收、补样和分装。', 'technician', 10, '{"stage":"receiving"}'::jsonb),
    ('qc', 'QC', '浓度、纯度、完整性、判定和复测。', 'technician', 20, '{"stage":"qc"}'::jsonb),
    ('prep', '制备', '反应体系、建库、PCR、pooling 和制备记录。', 'technician', 30, '{"stage":"prep"}'::jsonb),
    ('sequencing', '上机', 'run planning、仪器选择、plate/lane 分配和上机记录。', 'technician', 40, '{"stage":"sequencing"}'::jsonb),
    ('analysis', '分析', 'pipeline 启动、分析 QC 和异常复核。', 'analyst', 50, '{"stage":"analysis"}'::jsonb),
    ('result_release', '结果发布', '结果审核、报告生成和客户通知。', 'analyst', 60, '{"stage":"release"}'::jsonb),
    ('exceptions', '异常处理', '样品、QC、仪器、数据、客户信息和 SLA 异常处理。', 'lab_manager', 70, '{"stage":"exception"}'::jsonb)
ON CONFLICT (queue_code) DO UPDATE SET
    name_zh = EXCLUDED.name_zh,
    description = EXCLUDED.description,
    default_role = EXCLUDED.default_role,
    sort_order = EXCLUDED.sort_order,
    metadata = EXCLUDED.metadata,
    updated_at = now();

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT value)
  FROM jsonb_array_elements_text(permissions::jsonb || '["lab:*"]'::jsonb) AS value
)::jsonb
WHERE name IN ('admin', 'lab_manager');

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT value)
  FROM jsonb_array_elements_text(permissions::jsonb || '["lab:read","lab:update"]'::jsonb) AS value
)::jsonb
WHERE name IN ('technician', 'analyst');

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT value)
  FROM jsonb_array_elements_text(permissions::jsonb || '["lab:read"]'::jsonb) AS value
)::jsonb
WHERE name = 'sales';
