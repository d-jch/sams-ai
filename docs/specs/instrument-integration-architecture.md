# SAMS 仪器接入与无人实验室自动化架构

## 目标

仪器接入层的目标是把 SAMS 从“人工上传结果”的 LIMS 演进为能生成
worklist、接收仪器事件、自动采集结果、触发分析流程，并最终驱动机器人任务的自动化平台。

短期目标：

- 从 `lab_tasks` 和 `instrument_runs` 生成仪器可读 worklist。
- 采集仪器输出目录或 adapter 回调事件。
- 将原始文件自动登记为 `result_files`。
- 记录每一步的 audit/event，保证可追溯。

长期目标：

- 所有仪器、pipeline、机器人都通过 adapter 接入。
- 常规流程自动推进，异常进入 `exceptions`。
- 人员只处理审批、维护、异常和合规复核。

## 非目标

- MVP 不直接控制仪器硬件。
- MVP 不实现实时双向仪器协议，只支持文件型 worklist 和结果采集。
- MVP 不强制统一所有厂商格式，先建立内部标准 envelope。
- MVP 不绕过人工结果发布审批。

## 总体架构

核心链路：

1. 客户提交订单。
2. 服务目录确定 `service_version` 和默认 workflow。
3. `lab_tasks` 推进到上机任务。
4. 系统创建 `instrument_runs`。
5. 系统导出 worklist。
6. 仪器或 operator 执行 run。
7. adapter 或 watcher 采集输出文件和事件。
8. 系统写入 `instrument_events` 和 `result_files`。
9. 触发 `pipeline_runs` 或进入分析队列。
10. QC/结果通过后进入 release queue。

## Worklist Export / Import

### 内部标准 worklist

所有仪器导出前先生成内部 JSON worklist，再由 adapter 转为厂商 CSV、XLSX、TXT 或
XML。

```json
{
  "worklistId": "wl_20260620_001",
  "instrumentRunId": "uuid",
  "serviceCode": "sanger_sequencing",
  "serviceVersion": "2026.1",
  "formatVersion": "1.0",
  "items": [
    {
      "sampleId": "uuid",
      "sampleCode": "SMP-0001",
      "orderItemId": "uuid",
      "position": { "plate": "P1", "well": "A01" },
      "assay": "sanger",
      "parameters": {
        "primerName": "M13F",
        "sequencingRequirement": "single_read"
      }
    }
  ]
}
```

### Export 规则

- worklist 必须包含 `instrumentRunId`、样品标识、位置、服务版本。
- 导出文件必须记录 checksum。
- 导出后 `instrument_runs.status = planned`。
- worklist 文件路径记录在 `instrument_runs.worklist_uri`。
- 导出事件写入 `instrument_events`。

### Import 规则

导入可来自三类来源：

- operator 上传 run 输出包。
- watcher 监听输出目录。
- adapter 调用 API 上报完成事件。

导入必须幂等：

- 使用 `adapter_event_id` 去重。
- 使用文件 checksum 去重。
- 同一 `instrument_run_id + sample_id + file_type`
  重复导入时创建新版本或忽略，不能覆盖已发布结果。

## 数据模型

### `instrument_adapters`

| 字段                        | 类型         | 说明                                                    |
| --------------------------- | ------------ | ------------------------------------------------------- |
| `id`                        | UUID         | 主键                                                    |
| `adapter_code`              | VARCHAR(64)  | 稳定代码                                                |
| `name`                      | VARCHAR(128) | 适配器名称                                              |
| `adapter_type`              | VARCHAR(64)  | `file_watcher` / `api_push` / `manual_upload` / `robot` |
| `service_generation`        | VARCHAR(32)  | `sanger` / `ngs` / `long_read`                          |
| `vendor` / `model`          | VARCHAR(128) | 厂商和型号                                              |
| `auth_mode`                 | VARCHAR(32)  | `hmac` / `mtls` / `token`                               |
| `status`                    | VARCHAR(32)  | active、disabled、maintenance                           |
| `last_heartbeat_at`         | TIMESTAMPTZ  | 最近心跳                                                |
| `config`                    | JSONB        | 输入输出目录、格式、映射                                |
| `created_at` / `updated_at` | TIMESTAMPTZ  | 时间                                                    |

### `instrument_events`

| 字段                | 类型         | 说明                                                                    |
| ------------------- | ------------ | ----------------------------------------------------------------------- |
| `id`                | UUID         | 主键                                                                    |
| `adapter_id`        | UUID         | FK                                                                      |
| `adapter_event_id`  | VARCHAR(128) | adapter 侧唯一 ID                                                       |
| `instrument_run_id` | UUID         | 关联 run                                                                |
| `event_type`        | VARCHAR(64)  | `worklist.exported` / `run.started` / `file.detected` / `run.completed` |
| `event_time`        | TIMESTAMPTZ  | 仪器事件时间                                                            |
| `received_at`       | TIMESTAMPTZ  | SAMS 接收时间                                                           |
| `payload`           | JSONB        | 原始事件                                                                |
| `signature_valid`   | BOOLEAN      | 签名是否通过                                                            |
| `processing_status` | VARCHAR(32)  | pending、processed、failed、ignored                                     |
| `error_message`     | TEXT         | 错误                                                                    |

唯一约束：

- `(adapter_id, adapter_event_id)`

### `automation_jobs`

| 字段                      | 类型               | 说明                                                                      |
| ------------------------- | ------------------ | ------------------------------------------------------------------------- |
| `id`                      | UUID               | 主键                                                                      |
| `job_type`                | VARCHAR(64)        | `export_worklist` / `ingest_result` / `start_pipeline` / `release_result` |
| `status`                  | VARCHAR(32)        | queued、running、succeeded、failed、cancelled                             |
| `priority`                | VARCHAR(16)        | normal、high、urgent                                                      |
| `lab_task_id`             | UUID               | 可空                                                                      |
| `instrument_run_id`       | UUID               | 可空                                                                      |
| `result_file_id`          | UUID               | 可空                                                                      |
| `attempt_count`           | INTEGER            | 重试次数                                                                  |
| `max_attempts`            | INTEGER            | 最大重试                                                                  |
| `idempotency_key`         | VARCHAR(128)       | 幂等 key                                                                  |
| `input_payload`           | JSONB              | 输入                                                                      |
| `output_payload`          | JSONB              | 输出                                                                      |
| `next_run_at`             | TIMESTAMPTZ        | 下次执行                                                                  |
| `locked_at` / `locked_by` | TIMESTAMPTZ / TEXT | worker 锁                                                                 |

### `robot_tasks`

| 字段               | 类型        | 说明                                           |
| ------------------ | ----------- | ---------------------------------------------- |
| `id`               | UUID        | 主键                                           |
| `lab_task_id`      | UUID        | 关联实验任务                                   |
| `robot_adapter_id` | UUID        | 机器人 adapter                                 |
| `task_type`        | VARCHAR(64) | pick、place、transfer、seal、unseal            |
| `status`           | VARCHAR(32) | queued、dispatched、running、completed、failed |
| `source_location`  | JSONB       | rack/plate/well                                |
| `target_location`  | JSONB       | rack/plate/well                                |
| `command_payload`  | JSONB       | 机器人命令                                     |
| `result_payload`   | JSONB       | 执行结果                                       |
| `error_message`    | TEXT        | 错误                                           |

## 文件 Watcher 和 Result Ingestion

Watcher 职责：

- 监听配置目录。
- 识别新文件或 run 完成标记。
- 计算 checksum。
- 提取 run/sample/reaction 标识。
- 调用 SAMS API 上报事件。

SAMS ingestion 职责：

- 校验 adapter 身份和签名。
- 根据 `instrument_run_id`、文件名、manifest 或 metadata 关联样品。
- 写入 `result_files`，默认 `is_released = false`。
- 写入 `instrument_events`。
- 必要时创建 `pipeline_runs` 或 `lab_tasks`。
- 失败时创建 `exceptions`。

文件分类：

| 类型     | 示例                              |
| -------- | --------------------------------- |
| raw      | `.ab1`、FASTQ、BAM、POD5          |
| qc       | FastQC、run metrics、Q-score      |
| analysis | VCF、count matrix、taxonomy table |
| report   | PDF、HTML、CSV summary            |
| manifest | sample sheet、run manifest        |

## Adapter 认证、签名、幂等和重试

### 认证

MVP 支持 HMAC token：

- adapter 拥有 `adapter_code` 和 secret。
- 请求头包含 `x-sams-adapter`、`x-sams-timestamp`、`x-sams-signature`。
- 签名内容为 `timestamp + method + path + body_sha256`。
- 时间窗口默认 5 分钟。

V2/V3 支持 mTLS：

- 每个 adapter 有客户端证书。
- 证书和 adapter 绑定。
- 证书轮换写审计。

### 幂等

所有写入 API 必须支持：

- `Idempotency-Key` 请求头。
- `adapter_event_id` 唯一约束。
- 文件 checksum 去重。
- job `idempotency_key`。

### 重试

- adapter 网络失败可指数退避重试。
- SAMS 处理失败写 `automation_jobs`。
- 可重试错误：网络、临时存储失败、pipeline worker 不可用。
- 不可重试错误：签名错误、未知 run、未知样品、schema 不匹配。
- 达到最大重试后创建 exception。

## Sanger / NGS / Long-read 接入差异

| 类型      | Worklist                             | 结果采集                            | 关键关联             |
| --------- | ------------------------------------ | ----------------------------------- | -------------------- |
| Sanger    | plate/well + primer + reaction       | `.ab1`、`.seq`、QC summary          | reaction/sample/well |
| NGS       | sample sheet + index + lane/flowcell | FASTQ、run metrics、BCL/InterOp     | sample/library/lane  |
| Long-read | sample/library + flowcell            | POD5/FAST5、BAM、basecalling report | sample/library/run   |

Sanger 优先做：

- 96 孔板 run sheet。
- `.ab1` 自动登记。
- 根据文件名或 manifest 关联 reaction。

NGS 优先做：

- sample sheet export。
- FASTQ manifest ingest。
- pipeline run 自动创建。

Long-read 优先做：

- flowcell run metadata。
- basecalling 输出 ingest。
- 长读长 QC metrics。

## 与核心模型的关系

| 模型                      | 关系                                             |
| ------------------------- | ------------------------------------------------ |
| `lab_tasks`               | 上机、导出 worklist、采集结果都可对应任务        |
| `instrument_runs`         | 仪器运行的中心实体                               |
| `result_files`            | ingestion 最终产物，发布前默认客户不可见         |
| `pipeline_runs`           | 原始结果采集后触发分析                           |
| `exceptions`              | adapter、文件、pipeline、QC 失败统一进入异常队列 |
| `audit_log` / `event_log` | 所有自动化动作必须可追溯                         |

状态推进：

1. `lab_task.status = completed` 可推进 `samples.status = sequencing` 或
   `analysis`。
2. `instrument_run.status = completed` 可创建 analysis task。
3. `result_files` 完整后可进入 release queue。
4. 自动推进必须写明 actor：`system:<adapter_code>` 或
   `system:automation_worker`。

## API 规划

| Method | Path                                          | 说明            |
| ------ | --------------------------------------------- | --------------- |
| POST   | `/api/v1/instrument-runs/:id/worklist/export` | 导出 worklist   |
| POST   | `/api/v1/instrument-adapters/:id/heartbeat`   | adapter 心跳    |
| POST   | `/api/v1/instrument-adapters/:id/events`      | 上报事件        |
| POST   | `/api/v1/instrument-runs/:id/results/ingest`  | ingest 结果     |
| GET    | `/api/v1/automation/jobs`                     | 自动化 job 列表 |
| POST   | `/api/v1/automation/jobs/:id/retry`           | 重试 job        |
| POST   | `/api/v1/robot-tasks`                         | 创建机器人任务  |
| POST   | `/api/v1/robot-tasks/:id/events`              | 机器人事件      |

## 实施顺序

### MVP

1. `instrument_events` 表。
2. `instrument_adapters` 表。
3. Sanger worklist JSON export。
4. 手工上传 run result package。
5. `.ab1` 自动登记到 `result_files`。
6. 签名校验和幂等 key。
7. 失败创建 exception。

### V2

1. file watcher adapter。
2. Sanger 输出目录自动 ingest。
3. NGS sample sheet export。
4. FASTQ manifest ingest。
5. `automation_jobs` worker。
6. retry/backoff 和 dead-letter queue。

### V3

1. pipeline template/run 触发。
2. QC rule 自动判定。
3. release queue 自动准备结果包。
4. adapter mTLS。
5. observability dashboard。

### V4

1. `robot_tasks`。
2. rack/plate/well 全条码位置模型。
3. robot adapter SDK。
4. 闭环异常复核。
5. 常规结果自动发布，异常人工审批。

## 测试计划

单元测试：

- HMAC 签名校验。
- idempotency key 去重。
- worklist JSON schema 校验。
- 文件名/manifest 到 sample/reaction 的关联。

集成测试：

- 创建 instrument run 并导出 worklist。
- adapter 上报 `run.completed` 事件。
- 重复事件不会重复创建 result file。
- 结果 ingest 后创建 analysis task。
- 失败事件创建 exception。

E2E 测试：

- staff 创建 Sanger run，导出 worklist。
- 上传模拟 `.ab1` 包。
- 系统显示结果待审核。
- 审核发布后客户可下载。

安全测试：

- 无签名请求被拒绝。
- 过期 timestamp 被拒绝。
- 错误 adapter 无法写入其他 run。
- 重放请求不重复执行。

## 风险

| 风险                     | 缓解                                           |
| ------------------------ | ---------------------------------------------- |
| 厂商格式差异过大         | 内部标准 worklist + adapter 转换               |
| 文件名无法可靠关联样品   | 强制 manifest，文件名只做辅助                  |
| 自动采集重复写结果       | checksum + event id + idempotency key          |
| adapter 权限过大         | 每个 adapter 只绑定允许的 instrument/service   |
| 原始数据很大             | result file 只存 metadata 和对象存储 key       |
| 自动推进状态错误         | 自动动作先写 event，关键发布保留人工审批       |
| 机器人失败破坏 custody   | robot task 必须写 source/target/location event |
| 排产和仪器真实状态不一致 | heartbeat、run event、人工 override 都进入审计 |
