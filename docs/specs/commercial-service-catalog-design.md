# SAMS 商业化测序服务目录设计

## 背景与目标

SAMS 当前已经能支撑客户注册、portal 下单、Sanger
反应表、样品生命周期、结果上传下载和客户隔离测试。下一阶段的核心不是继续把每一种测序服务写成一套独立表单，而是建立可版本化的商业服务目录，让一代、二代、三代和定制项目都能通过统一模型进入订单、样品、实验任务、结果包和自动化流程。

目标：

- 客户从 portal 选择测序服务，系统展示样品要求、预计 TAT、价格规则和结果包。
- 每个服务有独立表单 schema、样品要求、QC 规则、结果文件定义和版本。
- 现有 Sanger 订单不推倒重写，而是作为 `service_code = "sanger"`
  的第一个服务版本接入。
- 员工端可以配置服务、审核订单、报价、排产，并逐步派生 `lab_tasks` 和
  `instrument_runs`。
- 数据模型为后续自动 worklist、仪器接入、pipeline 编排和无人实验室闭环保留接口。

非目标：

- MVP 不实现完整计费、库存、机器人调度和多 pipeline 编排。
- MVP 不把所有历史订单强制迁移到完整服务目录，只补齐兼容字段和映射。
- MVP 不让客户自定义任意字段，所有动态表单必须由后台发布的 schema 驱动。

## 服务分类

服务目录使用 `service_categories` 作为商业分类，用 `services` 表示可售卖服务，用
`service_versions` 锁定 SOP、表单、价格和结果包版本。

建议分类：

| category_code    | 中文名         | 覆盖服务                                                      |
| ---------------- | -------------- | ------------------------------------------------------------- |
| `sanger`         | 一代测序       | Sanger sequencing、plasmid sequencing、PCR product sequencing |
| `ngs_short_read` | 二代短读长测序 | WGS、WES、RNA-seq、metagenomics、16S/ITS、amplicon            |
| `long_read`      | 三代长读长测序 | Nanopore、PacBio、HiFi、full-length transcript                |
| `genotyping`     | 分型与靶向检测 | SNP panel、fragment analysis、定制 panel                      |
| `custom_project` | 定制项目       | 非标准建库、联合分析、方法开发                                |
| `qc_only`        | 质控服务       | DNA/RNA QC、浓度测定、完整性检测                              |

MVP 先发布：

1. `sanger_sequencing`
2. `plasmid_sequencing`
3. `pcr_product_sequencing`
4. `amplicon_sequencing`

V2 发布：

1. `wgs`
2. `wes`
3. `rna_seq`
4. `metagenomics`
5. `sixteen_s_its`

V3 发布：

1. `nanopore_long_read`
2. `pacbio_hifi`
3. `custom_sequencing_project`

## 数据模型

### `service_categories`

服务大类，用于导航、权限、报表和默认流程。

| 字段                        | 类型         | 说明           |
| --------------------------- | ------------ | -------------- |
| `id`                        | UUID         | 主键           |
| `category_code`             | VARCHAR(64)  | 稳定代码，唯一 |
| `name_zh`                   | VARCHAR(128) | 中文名         |
| `name_en`                   | VARCHAR(128) | 英文名         |
| `description`               | TEXT         | 客户可见说明   |
| `display_order`             | INTEGER      | portal 排序    |
| `is_active`                 | BOOLEAN      | 是否启用       |
| `metadata`                  | JSONB        | 扩展配置       |
| `created_at` / `updated_at` | TIMESTAMPTZ  | 时间戳         |

### `services`

可售卖服务定义，不直接存 SOP 细节。

| 字段                    | 类型         | 说明                                      |
| ----------------------- | ------------ | ----------------------------------------- |
| `id`                    | UUID         | 主键                                      |
| `category_id`           | UUID         | FK 到 `service_categories`                |
| `service_code`          | VARCHAR(64)  | 稳定代码，唯一，例如 `sanger_sequencing`  |
| `name_zh` / `name_en`   | VARCHAR(255) | 服务名                                    |
| `short_description`     | TEXT         | 列表页说明                                |
| `description`           | TEXT         | 详情页说明                                |
| `generation`            | VARCHAR(32)  | `sanger` / `ngs` / `long_read` / `custom` |
| `default_tat_days`      | INTEGER      | 默认周转时间                              |
| `requires_quote`        | BOOLEAN      | 是否必须人工报价                          |
| `requires_staff_review` | BOOLEAN      | 提交后是否必须人工审核                    |
| `is_portal_visible`     | BOOLEAN      | 是否展示给客户                            |
| `is_active`             | BOOLEAN      | 是否可下单                                |
| `metadata`              | JSONB        | 标签、图标、限制                          |

### `service_versions`

所有可执行配置都挂在版本上。订单提交时必须保存
`service_version_id`，避免后续服务升级影响历史订单。

| 字段                              | 类型        | 说明                           |
| --------------------------------- | ----------- | ------------------------------ |
| `id`                              | UUID        | 主键                           |
| `service_id`                      | UUID        | FK 到 `services`               |
| `version`                         | VARCHAR(32) | 例如 `2026.1`                  |
| `status`                          | VARCHAR(32) | `draft` / `active` / `retired` |
| `effective_from` / `effective_to` | DATE        | 生效区间                       |
| `sop_code`                        | VARCHAR(64) | SOP 编号                       |
| `default_order_item_status`       | VARCHAR(32) | 默认 `pending`                 |
| `default_lab_workflow`            | JSONB       | 后续生成 `lab_tasks` 的模板    |
| `created_by` / `approved_by`      | UUID        | 配置人、审批人                 |
| `approved_at`                     | TIMESTAMPTZ | 审批时间                       |
| `metadata`                        | JSONB       | 扩展                           |

约束：

- 同一 `service_id` 同一时间只能有一个 `active` 版本。
- `draft` 不允许 portal 下单。
- `retired` 版本仍可查询历史订单。

### `service_requirements`

定义样品、运输、引物、文库和数据交付要求。

| 字段                     | 类型        | 说明                                                          |
| ------------------------ | ----------- | ------------------------------------------------------------- |
| `id`                     | UUID        | 主键                                                          |
| `service_version_id`     | UUID        | FK                                                            |
| `sample_type`            | VARCHAR(64) | `plasmid` / `pcr_product` / `genomic_dna` / `rna` / `library` |
| `min_volume_ul`          | NUMERIC     | 最小体积                                                      |
| `min_concentration`      | NUMERIC     | 最低浓度                                                      |
| `concentration_unit`     | VARCHAR(32) | `ng/uL` 等                                                    |
| `min_mass_ng`            | NUMERIC     | 最低总量                                                      |
| `purity_requirements`    | JSONB       | A260/280、A260/230、RIN 等                                    |
| `container_requirements` | JSONB       | 管、板、条码、孔位                                            |
| `shipping_requirements`  | JSONB       | 常温、干冰、冷链                                              |
| `primer_requirements`    | JSONB       | Sanger 引物规则                                               |
| `acceptance_policy`      | JSONB       | 通过、复测、拒收、补样                                        |

### `service_form_schemas`

Portal 动态表单 schema。MVP 可以使用内部 JSON schema 子集，不必一次引入完整 JSON
Schema validator，但字段必须可验证、可渲染、可版本化。

| 字段                   | 类型        | 说明                     |
| ---------------------- | ----------- | ------------------------ |
| `id`                   | UUID        | 主键                     |
| `service_version_id`   | UUID        | FK                       |
| `schema_version`       | VARCHAR(32) | 表单 schema 版本         |
| `form_schema`          | JSONB       | 字段、分组、校验、默认值 |
| `ui_schema`            | JSONB       | portal 展示配置          |
| `bulk_template_schema` | JSONB       | 批量上传模板             |
| `validation_rules`     | JSONB       | 跨字段校验               |

字段示例：

```json
{
  "fields": [
    {
      "name": "sampleName",
      "type": "text",
      "required": true,
      "pattern": "[A-Za-z0-9._-]{1,64}"
    },
    {
      "name": "primerType",
      "type": "select",
      "options": ["通用", "自定义"]
    }
  ]
}
```

### `service_result_schemas`

定义客户应收到什么，不直接存文件内容。

| 字段                  | 类型        | 说明                                   |
| --------------------- | ----------- | -------------------------------------- |
| `id`                  | UUID        | 主键                                   |
| `service_version_id`  | UUID        | FK                                     |
| `result_package_code` | VARCHAR(64) | `sanger_standard` / `rna_seq_standard` |
| `expected_files`      | JSONB       | 文件类型、扩展名、是否必需             |
| `qc_metrics_schema`   | JSONB       | 指标名、单位、阈值                     |
| `release_policy`      | JSONB       | 人工审核或自动发布                     |
| `retention_policy`    | JSONB       | 原始数据和结果保存时间                 |

Sanger 标准结果包：

- `.ab1` 原始峰图，内部可见或客户可见由策略决定。
- `.seq` 或 `.fasta` 碱基序列。
- QC 摘要。
- 可选 PDF 报告。

RNA-seq 标准结果包：

- FASTQ 或受控下载链接。
- QC 报告。
- 比对/定量结果。
- 差异分析结果和图表。
- 方法说明。

### `service_pricing_rules`

MVP 只做报价规则，不做完整财务结算。

| 字段                      | 类型          | 说明                                                      |
| ------------------------- | ------------- | --------------------------------------------------------- |
| `id`                      | UUID          | 主键                                                      |
| `service_version_id`      | UUID          | FK                                                        |
| `currency`                | VARCHAR(3)    | 默认 `CNY`                                                |
| `pricing_model`           | VARCHAR(64)   | `per_reaction` / `per_sample` / `per_gb` / `custom_quote` |
| `base_price`              | NUMERIC(12,2) | 起步价                                                    |
| `unit_price`              | NUMERIC(12,2) | 单价                                                      |
| `unit_name`               | VARCHAR(64)   | `reaction` / `sample` / `Gb`                              |
| `rush_surcharge_rules`    | JSONB         | 加急规则                                                  |
| `discount_rules`          | JSONB         | 合同价、批量价                                            |
| `valid_from` / `valid_to` | DATE          | 生效区间                                                  |

## 兼容现有 Sanger 模型

现有模型已有关键兼容点：

- `orders` 负责客户、状态、报价、联系人、交付和 metadata。
- `order_items.service_type` 与 `order_items.service_name` 可以映射服务。
- `order_items.sequencing_config` 可以保存服务特定参数。
- `order_item_reactions` 保存 Sanger 反应级数据。
- `samples.order_id` 和 `samples.order_item_id` 已能关联订单项目。

MVP 迁移策略：

1. 新增 `services` 和 `service_versions`，发布 `sanger_sequencing@2026.1`。
2. 给 `order_items` 增加可空
   `service_id`、`service_version_id`、`service_code`。
3. 新建订单必须写入 `service_version_id`。
4. 旧订单通过 `service_type = "sanger"` 或 `metadata` 映射为
   Sanger，不强制回填。
5. `createPortalSangerOrderWithSamples` 保持当前行为，但内部创建 `order_items`
   时补齐服务目录字段。
6. `SangerReactionTable` 暂时保留为专用 island；后续再抽象为 schema-driven form
   renderer。

这样能避免一次大重构，也能让后续 NGS 服务复用订单骨架。

## Portal 下单体验

目标页面：

| 路径                                 | 说明                             |
| ------------------------------------ | -------------------------------- |
| `/portal/services`                   | 服务目录、筛选、样品要求、TAT    |
| `/portal/services/:serviceCode`      | 服务详情、价格说明、结果包说明   |
| `/portal/my-orders/new`              | 服务选择入口                     |
| `/portal/my-orders/new/:serviceCode` | 服务专用下单表单                 |
| `/portal/my-orders/:id`              | 订单详情、状态、样品、报价、结果 |
| `/portal/results`                    | 结果中心                         |

用户流程：

1. 客户进入服务目录，按一代/二代/三代筛选。
2. 选择服务后查看样品要求、TAT、结果包、是否需要人工报价。
3. 填写动态表单或下载批量模板。
4. 保存草稿或提交订单。
5. 提交后系统创建 `orders`、`order_items`、`samples` 或服务专用明细。
6. 若 `requires_staff_review = true`，订单进入员工审核队列。
7. 客户可在订单详情查看报价、样品接收、QC、实验、分析、结果发布进度。

MVP UI 取舍：

- Sanger 继续使用现有 `SangerReactionTable`。
- 新服务先用服务选择页 + 静态表单占位。
- 动态表单 renderer 等服务目录字段稳定后再抽象。

## 员工端配置和审核体验

员工端需要三类能力：

### 服务配置

建议路径：

- `/admin/services`
- `/admin/services/:id`
- `/admin/services/:id/versions`

能力：

- 创建服务分类和服务。
- 编辑 `draft` 版本的表单、样品要求、结果包、价格规则。
- 审批并激活服务版本。
- 禁用 portal 展示或下单。
- 查看使用该服务版本的历史订单数量。

### 订单审核

建议路径：

- `/orders?queue=review`
- `/orders/:id/review`

能力：

- 检查客户提交的服务参数。
- 检查样品要求是否满足。
- 生成或调整报价。
- 要求客户补充信息。
- 确认进入生产队列。

### 生产衔接

service catalog 不直接执行实验，但应能生成后续任务：

- Sanger：接收样品、反应设置、上机、结果审核、发布。
- NGS：样品接收、QC、建库、pooling、上机、分析、报告。
- Long-read：样品 QC、片段选择、建库、上机、basecalling、分析。

这些流程在 V2 由 `lab_tasks` 和 `work_queues` 承接。

## API 设计

MVP public portal API：

| Method | Path                                 | 权限                     | 说明                      |
| ------ | ------------------------------------ | ------------------------ | ------------------------- |
| GET    | `/api/v1/services`                   | `portal:read` 或登录客户 | 服务列表                  |
| GET    | `/api/v1/services/:serviceCode`      | `portal:read` 或登录客户 | 服务详情和 active version |
| GET    | `/api/v1/services/:serviceCode/form` | 登录客户                 | 表单 schema               |
| POST   | `/api/v1/portal/orders`              | 登录客户                 | 按 `serviceCode` 创建订单 |
| POST   | `/api/v1/portal/orders/:id/submit`   | 订单所有者               | 提交草稿                  |

MVP staff/admin API：

| Method | Path                                          | 权限              | 说明         |
| ------ | --------------------------------------------- | ----------------- | ------------ |
| GET    | `/api/v1/admin/services`                      | `service:read`    | 服务管理列表 |
| POST   | `/api/v1/admin/services`                      | `service:create`  | 创建服务     |
| PATCH  | `/api/v1/admin/services/:id`                  | `service:update`  | 更新服务     |
| POST   | `/api/v1/admin/services/:id/versions`         | `service:update`  | 创建版本     |
| POST   | `/api/v1/admin/service-versions/:id/activate` | `service:approve` | 激活版本     |
| POST   | `/api/v1/orders/:id/review`                   | `order:update`    | 员工审核订单 |
| POST   | `/api/v1/orders/:id/quote`                    | `order:update`    | 生成报价     |

权限新增：

- `service:read`
- `service:create`
- `service:update`
- `service:approve`
- `pricing:read`
- `pricing:update`

安全不变量：

- Portal API 必须从 session 推导 customer，不接受客户端传入的 `customerId`。
- 服务版本 activation 必须写审计日志。
- 价格规则变更必须保留历史版本。
- 结果包定义不能绕过现有 `result_files` 所有权检查。

## 数据库迁移计划

### `014_service_catalog.sql`

- 创建 `service_categories`
- 创建 `services`
- 创建 `service_versions`
- 创建索引和唯一约束
- seed MVP 分类与 Sanger 服务

### `015_service_requirements_and_forms.sql`

- 创建 `service_requirements`
- 创建 `service_form_schemas`
- 创建 `service_result_schemas`
- 创建 `service_pricing_rules`
- seed `sanger_sequencing@2026.1`

### `016_order_items_service_version.sql`

- 给 `order_items` 增加：
  - `service_id UUID NULL`
  - `service_version_id UUID NULL`
  - `service_code VARCHAR(64) NULL`
- 添加索引：
  - `idx_order_items_service`
  - `idx_order_items_service_version`
- 新订单路径开始写入这些字段。
- 暂不对历史订单加 `NOT NULL`。

### `017_service_permissions.sql`

- 给 admin/manager 角色增加 `service:*` 和 `pricing:*`。
- 给 staff 角色增加 `service:read`。

## 测试计划

单元测试：

- 服务版本状态转换：`draft -> active -> retired`。
- 同一服务只能有一个 active 版本。
- 表单 schema 校验能拒绝缺失必填字段。
- 价格规则能按样本数、反应数和加急规则计算预估价。

集成测试：

- 客户获取服务列表时只能看到 `is_portal_visible = true` 且 `is_active = true`
  的服务。
- 创建 portal 订单时服务版本被锁定。
- 客户不能用另一个客户的 `customerId` 创建订单。
- 旧 Sanger 下单流程仍生成 `order_items`、`samples` 和 `order_item_reactions`。
- 员工激活服务版本会写 audit log。

E2E 测试：

- 客户打开 `/portal/services`，选择 Sanger，填写反应表，保存草稿，提交订单。
- 客户选择尚需人工报价的 NGS 服务，提交后看到“待审核/待报价”。
- staff 审核订单并生成报价。
- 客户查看订单详情和报价。
- 客户下载已发布结果，不能下载其他客户结果。

回归测试：

- 现有 Sanger order E2E 必须继续通过。
- `tests/integration/customer-isolation.test.ts` 需要扩展覆盖服务目录订单。

## 实施顺序

### MVP

1. 数据库服务目录基础表。
2. seed Sanger、plasmid、PCR product、amplicon 服务。
3. `order_items` 增加服务版本字段。
4. 现有 Sanger 下单写入 `service_version_id`。
5. `/portal/services` 和服务详情页。
6. `/admin/services` 只读配置页。
7. 服务目录 API。
8. 客户隔离和 Sanger 回归测试。

### V2

1. 服务版本管理 UI。
2. 动态表单 renderer。
3. NGS 服务订单草稿和提交。
4. 报价表 `quotes` / `quote_items`。
5. 员工订单审核队列。
6. `lab_tasks` 从服务版本 workflow 生成。

### V3

1. 结果包 schema 驱动 result upload/release。
2. QC rule schema 和自动判定。
3. `pipeline_templates` 与 `pipeline_runs`。
4. 自动 result ingestion。
5. SLA 预警和通知。

## 风险和取舍

| 风险                        | 处理方式                                                             |
| --------------------------- | -------------------------------------------------------------------- |
| 服务模型过早复杂化          | MVP 只做目录、版本、要求、表单、价格、结果包六张核心表               |
| Sanger 特殊字段污染通用模型 | Sanger 反应继续放 `order_item_reactions`，通用字段只存服务版本和配置 |
| 动态表单太早抽象失败        | MVP 保留 Sanger 专用 island，先让 schema 服务于配置和文档            |
| 历史订单迁移风险            | 只做可空字段和前向写入，不强制回填                                   |
| 价格规则变成财务系统        | MVP 只做报价估算和 quote，不做发票、收款、账期                       |
| 客户隔离被新 API 绕过       | Portal API 一律从 session 推导 customer，增加 P0 集成测试            |
| 自动化接口被业务 SOP 推翻   | service version 保存 SOP/workflow 版本，先人工审核再自动派生任务     |

## 开放问题

1. `plasmid_sequencing` 是否作为 Sanger 的子服务，还是独立服务。
2. 价格是否需要支持客户合同价、项目价、促销价和内部成本价。
3. NGS 数据交付是否直接提供大文件下载，还是只提供对象存储签名链接。
4. `service_form_schemas` 是否采用完整 JSON Schema，还是先用项目内轻量 schema。
5. 结果发布是否默认人工审批，哪些服务允许自动发布。
6. `lab_tasks` 是否从 `service_versions.default_lab_workflow` 自动生成，还是由
   staff 手工排产。
