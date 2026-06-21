# SAMS 实验室生产运营看板设计

## 目标

生产运营层的目标是把 SAMS 从订单/样品列表升级为商业化测序实验室的 work queue
系统。客户提交测序需求后，员工端应能按样品接收、QC、制备、上机、分析、结果发布和异常处理推进工作，并持续暴露产能、SLA、延期风险和自动化状态。

长期目标是让系统处理常规流程，人只处理异常。MVP
先实现可视化队列和人工状态推进，V2 引入
`lab_tasks`、`work_queues`、`instrument_runs`，V3 连接 pipeline 和自动 result
ingestion，V4 再接机器人与无人实验室闭环。

## 非目标

- MVP 不实现完整自动排产算法。
- MVP 不直接控制仪器或机器人。
- MVP 不替代现有样品、订单、结果文件模型。
- MVP 不引入复杂库存系统，只保留 `equipment` 和 `reagents` 的基础容量视图。

## Work Queue 设计

### 样品接收队列

入口条件：

- 订单已提交。
- 样品尚未 `received`。
- 或客户/物流信息显示样品已送达但未登记。

关键动作：

- 扫码或生成条码。
- 核对客户、订单、服务、样品名称和容器。
- 记录接收时间、接收人、位置和温控状态。
- 接收、拒收、要求补样、拆分派生样品。
- 写入 custody event。

关键指标：

- 今日待接收样品数。
- 超过接收 SLA 的包裹数。
- 拒收率和补样率。

### QC 队列

入口条件：

- 样品状态为 `received` 或 `qc_pending`。
- 服务要求中定义了 QC 门槛。

关键动作：

- 录入浓度、体积、总量、A260/280、A260/230、RIN、完整性。
- 通过、失败、复测、人工复核。
- 生成 QC 报告或 QC metric。
- 失败时创建 exception 或客户补样请求。

关键指标：

- 待 QC 样品数。
- QC 失败率。
- 复测率。
- QC 到制备的平均等待时间。

### 制备队列

入口条件：

- 样品 QC 通过。
- 服务 workflow 包含 prep/library/PCR/reaction setup。

关键动作：

- 分配技术员。
- 生成 prep worklist。
- 记录 plate/rack/well。
- 记录试剂批号和消耗。
- 完成制备并进入上机队列。

关键指标：

- 今日待制备任务数。
- plate 利用率。
- 试剂容量风险。
- 制备失败和重做率。

### 上机队列

入口条件：

- 制备完成，或 Sanger 反应待上机。
- 有可用仪器或计划 run。

关键动作：

- 创建 `instrument_run`。
- 选择仪器、run type、lane/flowcell/plate。
- 分配样品或反应。
- 导出 run sheet / worklist。
- 标记 run started/completed/failed。

关键指标：

- 仪器利用率。
- 待上机样品数。
- run 失败率。
- lane/flowcell/plate 利用率。

### 分析队列

入口条件：

- `instrument_run` 已完成。
- 原始数据已上传或 ingest。
- 服务绑定 pipeline template。

关键动作：

- 启动 pipeline。
- 查看 pipeline 状态。
- 记录分析 QC。
- 标记 pass/fail/review。
- 生成结果包。

关键指标：

- 待分析 run。
- pipeline 成功率。
- 平均分析耗时。
- review 队列积压。

### 结果发布队列

入口条件：

- 分析完成。
- 结果文件已生成。
- 服务结果包满足 release policy。

关键动作：

- 审核结果文件和 QC summary。
- 标记客户可见。
- 触发客户通知。
- 锁定发布版本。
- 记录 release audit event。

关键指标：

- 待发布订单。
- 发布前复核失败数。
- 结果发布 SLA。
- 客户下载率。

### 异常队列

入口条件：

- 样品异常、QC 失败、仪器失败、pipeline 失败、结果缺失、客户信息不完整、SLA
  风险。

关键动作：

- 分类异常。
- 分配 owner。
- 设置优先级和 due time。
- 关联订单、样品、任务、run、结果文件。
- 记录处理过程和证据。
- 关闭异常并回到正常队列。

关键指标：

- open exception 数。
- P0/P1 exception 数。
- 平均关闭时间。
- 重复异常类型排行。

## 角色视图

| 角色          | 默认首页                        | 主要动作                         |
| ------------- | ------------------------------- | -------------------------------- |
| `technician`  | 今日任务、扫码接收、QC、制备    | 接收、录 QC、完成 prep、上机准备 |
| `analyst`     | 待分析 run、pipeline、QC review | 启动/复核分析、处理数据异常      |
| `lab_manager` | 产能、SLA、延期、人员/仪器负载  | 调整优先级、分配人员、处理异常   |
| `sales`       | 客户订单、报价、延期风险        | 查看客户状态、沟通补样和延期     |
| `admin`       | 配置、权限、审计                | 管理服务、队列、角色和系统配置   |

## 数据模型

### `work_queues`

| 字段           | 类型         | 说明                                              |
| -------------- | ------------ | ------------------------------------------------- |
| `id`           | UUID         | 主键                                              |
| `queue_code`   | VARCHAR(64)  | `sample_receiving` / `qc` / `prep` / `sequencing` |
| `name_zh`      | VARCHAR(128) | 中文名                                            |
| `description`  | TEXT         | 说明                                              |
| `default_role` | VARCHAR(64)  | 默认处理角色                                      |
| `sort_order`   | INTEGER      | 排序                                              |
| `is_active`    | BOOLEAN      | 是否启用                                          |
| `metadata`     | JSONB        | 过滤条件、颜色、SLA 默认值                        |

### `lab_tasks`

| 字段                          | 类型        | 说明                                                                           |
| ----------------------------- | ----------- | ------------------------------------------------------------------------------ |
| `id`                          | UUID        | 主键                                                                           |
| `task_code`                   | VARCHAR(64) | 可读编号                                                                       |
| `queue_id`                    | UUID        | FK 到 `work_queues`                                                            |
| `order_id`                    | UUID        | 可空，关联订单                                                                 |
| `order_item_id`               | UUID        | 可空，关联服务项目                                                             |
| `sample_id`                   | UUID        | 可空，关联样品                                                                 |
| `instrument_run_id`           | UUID        | 可空，关联上机                                                                 |
| `task_type`                   | VARCHAR(64) | `receive` / `qc` / `prep` / `sequence` / `analysis` / `release`                |
| `status`                      | VARCHAR(32) | `pending` / `assigned` / `in_progress` / `blocked` / `completed` / `cancelled` |
| `priority`                    | VARCHAR(16) | `low` / `normal` / `high` / `urgent`                                           |
| `assigned_to`                 | UUID        | 处理人                                                                         |
| `due_at`                      | TIMESTAMPTZ | SLA 截止                                                                       |
| `started_at` / `completed_at` | TIMESTAMPTZ | 执行时间                                                                       |
| `input_payload`               | JSONB       | 执行输入                                                                       |
| `output_payload`              | JSONB       | 执行结果                                                                       |
| `blocked_reason`              | TEXT        | 阻塞原因                                                                       |
| `metadata`                    | JSONB       | 扩展                                                                           |

### `instrument_runs`

| 字段                          | 类型        | 说明                                                         |
| ----------------------------- | ----------- | ------------------------------------------------------------ |
| `id`                          | UUID        | 主键                                                         |
| `run_code`                    | VARCHAR(64) | 上机编号                                                     |
| `instrument_id`               | UUID        | FK 到 `equipment`                                            |
| `service_generation`          | VARCHAR(32) | `sanger` / `ngs` / `long_read`                               |
| `run_type`                    | VARCHAR(64) | `plate` / `flowcell` / `lane`                                |
| `status`                      | VARCHAR(32) | `planned` / `started` / `completed` / `failed` / `cancelled` |
| `planned_start_at`            | TIMESTAMPTZ | 计划开始                                                     |
| `started_at` / `completed_at` | TIMESTAMPTZ | 实际时间                                                     |
| `operator_id`                 | UUID        | 操作人                                                       |
| `worklist_uri`                | TEXT        | worklist 文件                                                |
| `raw_output_uri`              | TEXT        | 原始输出目录                                                 |
| `qc_summary`                  | JSONB       | run 级 QC                                                    |
| `metadata`                    | JSONB       | 扩展                                                         |

### `equipment`

| 字段               | 类型         | 说明                                  |
| ------------------ | ------------ | ------------------------------------- |
| `id`               | UUID         | 主键                                  |
| `equipment_code`   | VARCHAR(64)  | 仪器编号                              |
| `name`             | VARCHAR(128) | 名称                                  |
| `equipment_type`   | VARCHAR(64)  | sequencer、qPCR、fragment analyzer    |
| `vendor` / `model` | VARCHAR(128) | 厂商和型号                            |
| `status`           | VARCHAR(32)  | available、busy、maintenance、offline |
| `capacity`         | JSONB        | plate/lane/flowcell 能力              |
| `location`         | VARCHAR(128) | 位置                                  |
| `metadata`         | JSONB        | 扩展                                  |

### `reagents`

MVP 只记录批号和可用性，V2 再扩展库存数量。

| 字段           | 类型         | 说明                                   |
| -------------- | ------------ | -------------------------------------- |
| `id`           | UUID         | 主键                                   |
| `reagent_code` | VARCHAR(64)  | 编号                                   |
| `name`         | VARCHAR(128) | 名称                                   |
| `lot_number`   | VARCHAR(128) | 批号                                   |
| `expires_at`   | DATE         | 有效期                                 |
| `status`       | VARCHAR(32)  | available、reserved、expired、depleted |
| `metadata`     | JSONB        | 扩展                                   |

### `exceptions`

| 字段                                     | 类型         | 说明                                                  |
| ---------------------------------------- | ------------ | ----------------------------------------------------- |
| `id`                                     | UUID         | 主键                                                  |
| `exception_code`                         | VARCHAR(64)  | 编号                                                  |
| `severity`                               | VARCHAR(16)  | `P0` / `P1` / `P2` / `P3`                             |
| `category`                               | VARCHAR(64)  | sample、qc、instrument、pipeline、customer、sla       |
| `status`                                 | VARCHAR(32)  | open、assigned、waiting_customer、resolved、cancelled |
| `order_id` / `sample_id` / `lab_task_id` | UUID         | 关联对象                                              |
| `title`                                  | VARCHAR(255) | 标题                                                  |
| `description`                            | TEXT         | 描述                                                  |
| `owner_id`                               | UUID         | 负责人                                                |
| `due_at`                                 | TIMESTAMPTZ  | 处理截止                                              |
| `resolution`                             | TEXT         | 关闭说明                                              |
| `evidence`                               | JSONB        | 文件、截图、metric                                    |
| `created_at` / `resolved_at`             | TIMESTAMPTZ  | 时间                                                  |

## Fresh 页面规划

员工端：

- `/lab`：生产运营总览。
- `/lab/queues`：全部队列。
- `/lab/queues/:queueCode`：单队列列表。
- `/lab/tasks/:id`：任务详情和推进。
- `/lab/runs`：上机 run 列表。
- `/lab/runs/:id`：run 详情。
- `/lab/exceptions`：异常队列。
- `/lab/capacity`：产能、仪器、SLA。

Portal 联动：

- `/portal/my-orders/:id` 展示生产阶段摘要。
- `/portal/results` 展示已发布结果。
- 客户只能看到对外状态，不显示内部任务细节。

## API 规划

| Method | Path                                   | 权限                | 说明     |
| ------ | -------------------------------------- | ------------------- | -------- |
| GET    | `/api/v1/lab/queues`                   | `lab:read`          | 队列概览 |
| GET    | `/api/v1/lab/tasks`                    | `lab:read`          | 任务列表 |
| POST   | `/api/v1/lab/tasks/:id/assign`         | `lab:update`        | 分配任务 |
| POST   | `/api/v1/lab/tasks/:id/start`          | `lab:update`        | 开始任务 |
| POST   | `/api/v1/lab/tasks/:id/complete`       | `lab:update`        | 完成任务 |
| POST   | `/api/v1/lab/tasks/:id/block`          | `lab:update`        | 阻塞任务 |
| GET    | `/api/v1/instrument-runs`              | `instrument:read`   | run 列表 |
| POST   | `/api/v1/instrument-runs`              | `instrument:update` | 创建 run |
| POST   | `/api/v1/instrument-runs/:id/start`    | `instrument:update` | 开始 run |
| POST   | `/api/v1/instrument-runs/:id/complete` | `instrument:update` | 完成 run |
| GET    | `/api/v1/exceptions`                   | `exception:read`    | 异常列表 |
| POST   | `/api/v1/exceptions`                   | `exception:create`  | 创建异常 |
| POST   | `/api/v1/exceptions/:id/resolve`       | `exception:update`  | 关闭异常 |

新增权限：

- `lab:read`
- `lab:update`
- `instrument:read`
- `instrument:update`
- `exception:read`
- `exception:create`
- `exception:update`

## 与服务目录和样品生命周期的关系

`service_versions.default_lab_workflow` 定义服务默认任务模板。订单提交后：

1. `orders.status = submitted`。
2. 根据 `order_items.service_version_id` 读取 workflow。
3. 为每个样品或订单项目创建 `lab_tasks`。
4. 任务完成时推进 `samples.status` 和 `orders.status`。
5. 每个关键转换写 audit/event。

样品状态映射：

| 样品状态     | 默认队列       |
| ------------ | -------------- |
| `submitted`  | 样品接收       |
| `received`   | QC             |
| `qc_pending` | QC             |
| `qc_passed`  | 制备           |
| `in_prep`    | 制备           |
| `sequencing` | 上机           |
| `analysis`   | 分析           |
| `completed`  | 结果发布或归档 |

## SLA 和产能指标

核心指标：

- `order_age_hours`：订单从提交到当前的时间。
- `stage_wait_hours`：当前阶段等待时间。
- `task_cycle_time`：任务从 start 到 complete。
- `queue_backlog_count`：队列积压数。
- `sla_breach_count`：已超期数量。
- `sla_at_risk_count`：预计会超期数量。
- `instrument_utilization`：仪器利用率。
- `release_lead_time`：分析完成到结果发布耗时。

延期风险规则：

- 当前时间超过 `lab_tasks.due_at`：已延期。
- 预计处理时间超过剩余 SLA：有风险。
- 任一 P0/P1 exception 打开：订单有风险。
- 关键任务 blocked：订单有风险。

## 实施顺序

### MVP

1. 设计并创建 `work_queues` 和 `lab_tasks`。
2. seed 七个默认队列。
3. `/lab` 总览和 `/lab/queues/:queueCode`。
4. 从现有样品状态派生只读队列。
5. 支持任务分配、开始、完成、阻塞。
6. 记录 audit/event。
7. 添加 lab 权限。
8. E2E 覆盖 admin 登录后查看队列、推进 QC 任务。

### V2

1. `instrument_runs` 和 `equipment`。
2. run planning 页面。
3. worklist export。
4. `exceptions` 异常队列。
5. SLA 风险和延期看板。
6. `service_versions.default_lab_workflow` 自动生成任务。

### V3

1. pipeline run 队列。
2. 自动 result ingestion。
3. result release queue。
4. QC rule 自动判定。
5. 客户通知和 SLA 报告。

## 测试计划

单元测试：

- lab task 状态转换合法性。
- blocked/completed 任务对样品状态的影响。
- SLA 风险计算。
- workflow template 生成任务。

集成测试：

- 提交订单后生成接收/QC 任务。
- 技术员只能操作自己有权限的队列。
- 完成 QC 任务会推进样品状态并写 custody/audit。
- 创建 exception 会阻塞关联任务。
- 客户 portal 不暴露内部 lab task。

E2E 测试：

- admin 登录，进入 `/lab` 查看队列。
- technician 接收样品并记录 QC。
- lab_manager 查看 SLA 风险。
- analyst 处理分析队列。
- staff 发布结果后客户可以下载。

## 风险

| 风险                     | 缓解                                               |
| ------------------------ | -------------------------------------------------- |
| 队列和样品状态双写不一致 | MVP 先从样品状态派生队列，V2 再让任务驱动状态      |
| 任务粒度过细导致操作负担 | 按服务模板控制任务粒度，允许批量完成               |
| SLA 规则不可解释         | 保存每个任务的 due_at 和计算依据                   |
| 仪器模型过早复杂化       | 先只记录 run、仪器、worklist、状态                 |
| 异常队列变成备注系统     | 强制 severity、owner、due_at、resolution           |
| 客户看到内部异常         | Portal 只展示对外状态和客户可行动作                |
| 自动化覆盖人工 SOP       | 所有自动状态推进先写 audit，关键发布保留人工审批门 |
