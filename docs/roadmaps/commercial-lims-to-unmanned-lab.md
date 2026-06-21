# SAMS 商业化测序 LIMS 到无人实验室路线图

## 目标

SAMS 的长期目标不是只做样品、订单和结果文件的
CRUD，而是演化为商业化测序实验室的运营系统：

- 客户可以提交多代、多类型测序需求。
- 实验室可以接收样品、排产、执行 QC、制备、上机、分析、发布结果。
- 客户可以安全下载自己的结果和报告。
- 系统可以逐步接入仪器、自动生成 worklist、自动采集结果、触发分析流程。
- 最终形成“人处理异常，系统处理常规流程”的无人实验室平台。

## 当前基线

当前 SAMS 已具备这些基础能力：

- Fresh 2 + Deno + PostgreSQL 架构。
- 用户、角色、权限和 portal/customer 隔离。
- 客户注册、登录、下单入口。
- Sanger 订单与反应表。
- 样品、订单、客户、结果文件的核心领域模型。
- 样品状态生命周期和 custody event。
- 结果上传、下载和 portal 所有权校验。
- 客户隔离 P0 集成测试。
- 审计、安全、API、E2E、重构和测试计划文档。

主要缺口：

- 服务目录仍隐含在 Sanger 表单中，没有商业化 service catalog。
- 多测序类型的数据模型尚未抽象。
- 报价、价格、TAT、SLA、发票、账期缺失。
- 生产调度、仪器运行、reagent/equipment capacity 仍是占位。
- Bioinformatics pipeline、QC 规则、自动结果发布尚未建模。
- 仪器接入、worklist、result ingestion、机器人任务没有接口。

## 服务目录演进

商业化服务目录应从“一代 Sanger 表单”演进为可配置的 service catalog。

核心对象：

| 对象                    | 说明                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------- |
| `service_categories`    | 一代、二代、三代、分型、质控、定制项目                                                |
| `services`              | Sanger、Plasmid、Amplicon、WGS、WES、RNA-seq、Metagenomics、16S/ITS、Nanopore、PacBio |
| `service_versions`      | 服务 SOP、字段配置、价格和结果包会随时间变化                                          |
| `service_requirements`  | 样品类型、最低浓度、体积、纯度、运输条件                                              |
| `service_form_schema`   | portal 表单字段，支持不同服务的动态表单                                               |
| `service_result_schema` | 结果文件类型、报告模板、QC 指标                                                       |
| `service_pricing_rules` | 基础价、按样本价、按反应价、加急费、折扣、重测规则                                    |

MVP 先支持：

1. Sanger sequencing
2. Plasmid sequencing
3. PCR product sequencing
4. Amplicon sequencing

V2 扩展：

1. WGS
2. WES
3. RNA-seq
4. 16S/ITS
5. Metagenomics

V3 扩展：

1. Nanopore long-read
2. PacBio long-read
3. Custom sequencing project

## 订单模型演进

当前 `orders` + `order_items` + `order_item_reactions` 可以支撑 Sanger，但商业化
LIMS 需要区分：

- 商业订单：客户、合同、报价、发票、SLA。
- 技术请求：服务类型、样品、实验参数、结果要求。
- 实验任务：QC、制备、上机、分析、报告。

建议演进为：

| 层级   | 对象              | 说明                                    |
| ------ | ----------------- | --------------------------------------- |
| 商业层 | `orders`          | 客户订单、报价、付款、SLA               |
| 服务层 | `order_items`     | 每个服务项目，例如 Sanger 或 RNA-seq    |
| 样品层 | `samples`         | 实物样品和派生样品                      |
| 实验层 | `lab_tasks`       | QC、prep、sequencing、analysis、release |
| 仪器层 | `instrument_runs` | 一次上机运行                            |
| 结果层 | `result_files`    | 原始文件、分析结果、报告、QC 文件       |

## 客户 Portal 目标体验

客户应能完成：

1. 选择服务类型。
2. 查看样品要求和预计 TAT。
3. 填写服务特定参数。
4. 批量上传样品表。
5. 保存草稿、提交订单、撤回未接收订单。
6. 查看报价和订单状态。
7. 接收补样、QC 失败、结果发布通知。
8. 下载结果文件、报告、发票。
9. 查看历史订单和复用样品/引物/模板。

Portal 页面建议：

| 页面                                 | 说明                       |
| ------------------------------------ | -------------------------- |
| `/portal/services`                   | 服务目录和样品要求         |
| `/portal/my-orders/new`              | 服务选择入口               |
| `/portal/my-orders/new/:serviceCode` | 服务专用下单表单           |
| `/portal/my-orders/:id`              | 订单状态、样品、结果、报价 |
| `/portal/results`                    | 结果中心                   |
| `/portal/billing`                    | 报价、发票、账期           |

## 实验室运营目标体验

员工端应从列表页演进为 work queue：

| 队列         | 关键动作                                            |
| ------------ | --------------------------------------------------- |
| 样品接收队列 | 扫码、核对、拒收、补样、分装                        |
| QC 队列      | 浓度、纯度、完整性、判定、复测                      |
| 制备队列     | 反应体系、建库、PCR、pooling                        |
| 上机队列     | run planning、仪器选择、plate/lane 分配             |
| 分析队列     | pipeline 启动、QC 规则、异常复核                    |
| 结果发布队列 | 审核、报告生成、客户通知                            |
| 异常队列     | 样品污染、QC 失败、仪器失败、数据异常、客户补充信息 |

角色视图：

| 角色        | 视图重点                            |
| ----------- | ----------------------------------- |
| technician  | 今日待处理任务、扫码、QC、制备      |
| analyst     | 待分析 run、pipeline 状态、QC 异常  |
| lab_manager | 产能、SLA、延期、人员负载、仪器负载 |
| sales       | 客户订单、报价、延期风险、客户沟通  |
| admin       | 用户、权限、配置、审计              |

## 自动化架构

无人实验室不是一次完成，而是分阶段接入自动化。

### 阶段 1：数字化 LIMS

- 人工接收样品。
- 人工执行实验。
- 系统记录状态、custody、结果。
- 客户通过 portal 下载结果。

### 阶段 2：半自动 worklist

- 系统生成 QC worklist、prep worklist、sequencing run sheet。
- 技术员下载或扫码执行。
- 仪器结果仍人工上传。

### 阶段 3：仪器集成

- 系统生成仪器可读 worklist。
- 仪器输出目录被 watcher 监听。
- 原始文件自动 ingest 到 `result_files`。
- 系统自动关联 run、sample、reaction。

### 阶段 4：Pipeline 编排

- 每个服务绑定 pipeline template。
- 结果文件触发 pipeline run。
- pipeline 输出 QC metrics、报告和结果包。
- QC rule engine 自动判定 pass/fail/review。

### 阶段 5：机器人样品流转

- 样品盒、孔位、plate、rack、instrument slot 全部条码化。
- `lab_tasks` 可以派发给 robot adapter。
- 系统记录 robot execution event。
- 人只处理 exception。

### 阶段 6：闭环无人实验室

- 客户提交需求。
- 系统自动校验样品要求、报价、排产。
- 样品入库后自动路由。
- 仪器和 pipeline 自动执行。
- QC 通过后自动发布结果。
- 异常进入人工复核队列。

## 事件模型

建议引入事件流，不只依赖状态字段。

核心事件：

| 事件                       | 说明         |
| -------------------------- | ------------ |
| `order.submitted`          | 客户提交订单 |
| `sample.received`          | 样品接收     |
| `sample.qc_recorded`       | QC 结果记录  |
| `sample.qc_failed`         | QC 失败      |
| `lab_task.created`         | 创建实验任务 |
| `lab_task.assigned`        | 分配任务     |
| `instrument_run.planned`   | 计划上机     |
| `instrument_run.started`   | 上机开始     |
| `instrument_run.completed` | 上机完成     |
| `result.ingested`          | 结果自动采集 |
| `pipeline.started`         | 分析开始     |
| `pipeline.completed`       | 分析完成     |
| `result.released`          | 结果发布     |
| `exception.opened`         | 异常打开     |
| `exception.resolved`       | 异常关闭     |

这些事件应写入 `audit_log` 或独立的
`event_log`，并能驱动通知、任务创建和自动化。

## 新增核心表建议

| 表                     | 阶段 | 说明              |
| ---------------------- | ---- | ----------------- |
| `service_categories`   | MVP  | 服务大类          |
| `services`             | MVP  | 商业服务定义      |
| `service_versions`     | MVP  | 服务版本化        |
| `service_requirements` | MVP  | 样品要求          |
| `service_form_schemas` | MVP  | 动态表单 schema   |
| `quotes`               | MVP  | 报价              |
| `quote_items`          | MVP  | 报价明细          |
| `lab_tasks`            | V2   | 实验任务          |
| `work_queues`          | V2   | 队列定义          |
| `instrument_runs`      | V2   | 上机运行          |
| `instrument_run_items` | V2   | run 中的样品/反应 |
| `equipment`            | V2   | 仪器              |
| `reagents`             | V2   | 试剂              |
| `pipeline_templates`   | V3   | 分析流程模板      |
| `pipeline_runs`        | V3   | 分析执行记录      |
| `qc_rules`             | V3   | QC 规则           |
| `exceptions`           | V3   | 异常单            |
| `instrument_adapters`  | V4   | 仪器适配器        |
| `automation_jobs`      | V4   | 自动化作业        |
| `robot_tasks`          | V4   | 机器人任务        |

## API 路线

MVP：

- `GET /api/v1/services`
- `GET /api/v1/services/:code`
- `POST /api/v1/portal/orders`
- `GET /api/v1/portal/orders/:id`
- `GET /api/v1/portal/orders/:id/results`
- `GET /api/v1/portal/results/:resultId/download`

V2：

- `GET /api/v1/lab/queues`
- `GET /api/v1/lab/tasks`
- `POST /api/v1/lab/tasks/:id/assign`
- `POST /api/v1/lab/tasks/:id/complete`
- `POST /api/v1/instrument-runs`
- `POST /api/v1/instrument-runs/:id/start`
- `POST /api/v1/instrument-runs/:id/complete`

V3：

- `POST /api/v1/pipeline-runs`
- `GET /api/v1/pipeline-runs/:id`
- `POST /api/v1/qc-rules/evaluate`
- `POST /api/v1/results/:id/release`

V4：

- `POST /api/v1/automation/jobs`
- `GET /api/v1/automation/jobs/:id`
- `POST /api/v1/instrument-adapters/:id/heartbeat`
- `POST /api/v1/instrument-adapters/:id/events`

## 安全与合规

必须保持这些不变量：

- 客户只能访问自己的订单、样品、结果和发票。
- 结果文件下载必须同时满足认证、所有权或 RBAC。
- 每个自动化动作必须有 actor。机器人和系统任务使用 service account。
- 每个状态转换必须有 audit/event。
- 原始数据、分析结果、报告、QC 文件应有 checksum。
- 结果发布需要可配置的人工审批门。
- 异常关闭必须记录原因、处理人和证据。
- 仪器和 pipeline adapter 必须有认证、签名或 mTLS 方案。

## MVP 实施顺序

1. 服务目录和服务版本表。
2. Portal 服务选择页。
3. 将现有 Sanger 表单绑定为 `serviceCode = sanger`.
4. 增加订单服务类型字段和结果包定义。
5. 客户结果中心。
6. 报价基础表和订单报价状态。
7. 生产看板 MVP：待接收、待 QC、待上机、待分析、待发布。
8. 客户隔离、结果下载、订单状态的 P0 测试扩展。

## V2 实施顺序

1. `lab_tasks` 和 work queue。
2. 样品接收异常、拒收、补样。
3. QC 结果结构化。
4. instrument run planning。
5. equipment/reagent 基础模型。
6. dashboard operations view。

## V3 实施顺序

1. pipeline template/run。
2. 自动 result ingestion。
3. QC rule engine。
4. result release workflow。
5. SLA 预警和通知。

## V4 实施顺序

1. instrument adapter SDK。
2. worklist export/import 标准。
3. robot task model。
4. automation job scheduler。
5. closed-loop exception review。

## Top 20 风险

1. 服务模型过早复杂化，拖慢 MVP。
2. Sanger 特定字段污染通用订单模型。
3. 客户隔离在新增服务中被绕过。
4. 结果文件版本和发布状态不清晰。
5. 报价和实验执行状态耦合过深。
6. 样品异常流程缺失导致线下处理。
7. QC 规则不可解释，客户不信任结果。
8. 仪器输出格式多样，adapter 维护成本高。
9. pipeline 失败缺少可恢复机制。
10. 自动发布结果缺少人工审批门。
11. 机器人执行失败无法追踪 custody。
12. 设备/reagent capacity 不准导致排产错误。
13. SLA 没有实时预警，延期后才发现。
14. 审计日志无限增长且检索困难。
15. service account 权限过大。
16. 文件存储 key 和权限模型脱节。
17. 客户上传表格格式失控。
18. 多租户隔离测试没有覆盖新 endpoint。
19. 无人实验室异常分类不完整。
20. 自动化架构先于业务 SOP 固化，导致返工。

## 下一步

优先让 Claude 继续产出并落地：

1. `docs/specs/commercial-service-catalog-design.md`
2. `docs/specs/lab-operations-dashboard-design.md`
3. `docs/specs/instrument-integration-architecture.md`
4. `docs/specs/result-delivery-v2.md`
5. 服务目录 MVP 的数据库迁移设计
6. Portal service selection 的实现计划
