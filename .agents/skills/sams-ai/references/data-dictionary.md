# SAMS 数据字典

从迁移文件（`lib/db/migrations/`）和领域类型（`lib/domain/types.ts`）推断的数据库和领域数据字典。

## 约定

- **主键**：实体使用 UUID（`gen_random_uuid()`），关联/日志表使用 `SERIAL`
- **软删除**：`deleted_at TIMESTAMPTZ` 列；所有查询过滤 `WHERE deleted_at IS NULL`
- **审计列**：所有实体都有 `created_at`、`updated_at`、`created_by`、`updated_by`
- **JSONB 元数据**：大多数实体有 `metadata JSONB DEFAULT '{}'` 列
- **序列**：`sample_code_seq`、`order_code_seq`、`customer_code_seq` 用于人类可读的代码
- **命名**：数据库列使用 `snake_case`；领域类型使用 `camelCase`（由 `rowToXxx()` 函数映射）

### 标签模板 SQL 约定

所有数据库访问使用 `lib/db/query.ts` 中的参数化标签模板字面量：

```typescript
import { query, queryOne, execute } from "../db/query.ts";

// 标签模板 — 自动参数化
const users = await query<User>`SELECT * FROM users WHERE id = ${userId}`;
const user = await queryOne<User>`SELECT * FROM users WHERE id = ${userId}`;
await execute`UPDATE users SET is_active = ${false} WHERE id = ${id}`;

// 字符串 + 位置参数（用于动态 WHERE 子句）
const rows = await query<User>(
  `SELECT * FROM users WHERE is_active = $1 ORDER BY created_at DESC LIMIT $2`,
  true,
  20,
);
```

### 事务模式

```typescript
import { withTransaction } from "../db/transaction.ts";

const result = await withTransaction(async (client) => {
  const orderResult = await client.queryObject<any>({ text: "...", args: [...] });
  await client.queryObject({ text: "...", args: [...] });
  return orderResult.rows[0];
});
```

在事务内部，直接使用 `client.queryObject()`（而非标签模板辅助函数），配合 `{ text, args }` 对象。

---

## 实体

### users

| 列 | 类型 | 备注 |
|---|---|---|
| id | UUID PK | `gen_random_uuid()` |
| username | TEXT UNIQUE NOT NULL | 登录标识符 |
| email | TEXT UNIQUE NOT NULL | 登录标识符 |
| password_hash | TEXT NOT NULL | PBKDF2 哈希 |
| display_name | TEXT NOT NULL | |
| is_active | BOOLEAN DEFAULT true | 软禁用 |
| last_login_at | TIMESTAMPTZ | 由触发器更新 |
| created_by | UUID FK → users | |
| updated_by | UUID FK → users | |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |
| deleted_at | TIMESTAMPTZ | 软删除 |

**领域类型**：`UserSummary`、`UserDetail`（在 `lib/domain/user.ts` 中）

**关系**：
- 有多个 `sessions`
- 有多个 `user_roles` → `roles`
- 有多个 `audit_log` 条目

---

### sessions

| 列 | 类型 | 备注 |
|---|---|---|
| id | UUID PK | 会话 token |
| user_id | UUID FK → users NOT NULL | |
| expires_at | TIMESTAMPTZ NOT NULL | 8 小时 TTL |
| ip_address | TEXT | |
| user_agent | TEXT | |
| created_at | TIMESTAMPTZ | |

**领域类型**：`Session`（在 `utils.ts` 中）

---

### roles

| 列 | 类型 | 备注 |
|---|---|---|
| id | UUID PK | |
| name | TEXT UNIQUE NOT NULL | 例如 "admin"、"staff"、"customer" |
| description | TEXT | |

---

### user_roles

| 列 | 类型 | 备注 |
|---|---|---|
| user_id | UUID FK → users NOT NULL | |
| role_id | UUID FK → roles NOT NULL | |
| assigned_by | UUID FK → users | |
| assigned_at | TIMESTAMPTZ | |

---

### customers

| 列 | 类型 | 备注 |
|---|---|---|
| id | UUID PK | |
| customer_code | TEXT UNIQUE NOT NULL | `CUST-00001` 格式 |
| name | TEXT NOT NULL | 公司/实验室名称 |
| type | TEXT DEFAULT 'standard' | |
| user_id | UUID FK → users | Portal 用户链接 |
| contact_name | TEXT | |
| contact_email | TEXT | |
| contact_phone | TEXT | |
| address | JSONB | |
| billing_info | JSONB | |
| contract_type | TEXT | |
| is_active | BOOLEAN DEFAULT true | |
| notes | TEXT | |
| created_by | UUID FK → users | |
| updated_by | UUID FK → users | |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |
| deleted_at | TIMESTAMPTZ | 软删除 |
| metadata | JSONB DEFAULT '{}' | |

**领域类型**：`Customer`（在 `lib/domain/types.ts` 中）
**领域函数**：`listCustomers`、`getCustomerById`、`createCustomer`、`updateCustomer`、`deleteCustomer`（在 `lib/domain/customer.ts` 中）

**关系**：
- 有多个 `customer_contacts`
- 有多个 `orders`
- 有多个 `samples`
- 属于 `users`（通过 `user_id`，用于 Portal）

---

### customer_contacts

| 列 | 类型 | 备注 |
|---|---|---|
| id | UUID PK | |
| customer_id | UUID FK → customers NOT NULL | |
| name | TEXT NOT NULL | |
| role | TEXT | |
| email | TEXT | |
| phone | TEXT | |
| is_primary | BOOLEAN DEFAULT false | |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |

**领域类型**：`CustomerContact`

---

### orders

| 列 | 类型 | 备注 |
|---|---|---|
| id | UUID PK | |
| order_code | TEXT UNIQUE NOT NULL | `ORD-YYYYMMDD-0001` 格式 |
| customer_id | UUID FK → customers NOT NULL | |
| status | TEXT NOT NULL DEFAULT 'draft' | 参见 OrderStatus 枚举 |
| order_date | DATE | 提交时设置 |
| due_date | DATE | |
| completed_date | DATE | |
| quote_amount | NUMERIC | |
| quote_currency | TEXT DEFAULT 'CNY' | |
| quote_notes | TEXT | |
| quote_valid_until | DATE | |
| priority | TEXT DEFAULT 'normal' | |
| contact_name | TEXT | |
| contact_email | TEXT | |
| contact_phone | TEXT | |
| delivery_method | TEXT | |
| delivery_address | JSONB | |
| tracking_number | TEXT | |
| notes | TEXT | 客户可见的备注 |
| internal_notes | TEXT | 仅员工可见的备注 |
| created_by | UUID FK → users | |
| updated_by | UUID FK → users | |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |
| deleted_at | TIMESTAMPTZ | 软删除 |
| metadata | JSONB DEFAULT '{}' | |

**领域类型**：`Order`、`OrderWithRelations`
**领域函数**：`listOrders`、`getOrderById`、`createOrder`、`createPortalSangerOrderWithSamples`、`submitPortalOrder`、`revokePortalOrder`、`returnOrder`、`deletePortalDraftOrder`、`updatePortalDraftOrder`、`transitionOrderStatus`、`addOrderItem`（在 `lib/domain/order.ts` 中）

**关系**：
- 属于 `customers`
- 有多个 `order_items`
- 有多个 `samples`（通过 `order_id`）

---

### order_items

| 列 | 类型 | 备注 |
|---|---|---|
| id | UUID PK | |
| order_id | UUID FK → orders NOT NULL | |
| line_number | INTEGER NOT NULL | 订单内顺序编号 |
| service_type | TEXT NOT NULL | 例如 "sanger" |
| service_name | TEXT NOT NULL | 例如 "Sanger 测序" |
| description | TEXT | |
| quantity | INTEGER DEFAULT 1 | |
| unit_price | NUMERIC | |
| total_price | NUMERIC | |
| currency | TEXT DEFAULT 'CNY' | |
| sequencing_config | JSONB | Sanger 反应数组 |
| status | TEXT DEFAULT 'pending' | |
| due_date | DATE | |
| completed_date | DATE | |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |

**领域类型**：`OrderItem`

**关系**：
- 属于 `orders`
- 有多个 `order_item_reactions`

---

### order_item_reactions

| 列 | 类型 | 备注 |
|---|---|---|
| id | UUID PK | |
| order_item_id | UUID FK → order_items NOT NULL | |
| reaction_index | INTEGER NOT NULL | 项内从 0 开始 |
| sample_name | TEXT NOT NULL | |
| primer_name | TEXT NOT NULL | |
| template_type | TEXT | |
| sequencing_requirement | TEXT | |
| created_at | TIMESTAMPTZ | |

**唯一约束**：`(order_item_id, reaction_index)`

**关系**：
- 属于 `order_items`
- 有多个 `result_files`

---

### samples

| 列 | 类型 | 备注 |
|---|---|---|
| id | UUID PK | |
| sample_code | TEXT UNIQUE NOT NULL | `SAM-YYYYMMDD-0001` 格式 |
| barcode | TEXT NOT NULL | 默认为 sample_code |
| barcode_type | TEXT DEFAULT 'CODE128' | |
| sample_type_id | INTEGER FK → sample_types | |
| sample_name | TEXT | |
| organism | TEXT | |
| status | TEXT NOT NULL DEFAULT 'registered' | 参见 SampleStatus 枚举 |
| parent_id | UUID FK → samples | 用于派生样品 |
| relationship_type | TEXT | |
| order_id | UUID FK → orders | |
| order_item_id | UUID FK → order_items | |
| customer_id | UUID FK → customers | |
| collection_date | DATE | |
| collection_site | TEXT | |
| received_date | TIMESTAMPTZ | 接收时设置 |
| received_by | UUID FK → users | |
| volume_ul | NUMERIC | |
| concentration_ng_ul | NUMERIC | |
| mass_ng | NUMERIC | |
| a260_280 | NUMERIC | 紫外吸收比 |
| a260_230 | NUMERIC | 紫外吸收比 |
| rin_score | NUMERIC | RNA 完整性 |
| integrity_status | TEXT | |
| storage_location_id | UUID FK → storage_locations | |
| storage_condition | TEXT | |
| storage_date | TIMESTAMPTZ | |
| qc_status | TEXT | 'passed' / 'failed' |
| qc_date | TIMESTAMPTZ | |
| qc_by | UUID FK → users | |
| qc_notes | TEXT | |
| expiry_date | DATE | |
| disposed_date | TIMESTAMPTZ | |
| disposed_by | UUID FK → users | |
| disposal_method | TEXT | |
| created_by | UUID FK → users | |
| updated_by | UUID FK → users | |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |
| deleted_at | TIMESTAMPTZ | 软删除 |
| metadata | JSONB DEFAULT '{}' | |

**领域类型**：`Sample`、`SampleWithRelations`
**领域函数**：`listSamples`、`getSampleById`、`createSample`、`updateSample`、`transitionSampleStatus`、`recordCustodyEvent`、`getCustodyChain`、`recordQCResult`、`findByBarcode`（在 `lib/domain/sample.ts` 中）

**关系**：
- 属于 `customers`、`orders`、`order_items`
- 自引用：`parent_id` → `samples`
- 有多个 `sample_custody_events`
- 有多个 `sample_qc_results`
- 属于 `sample_types`、`storage_locations`

---

### sample_types

| 列 | 类型 | 备注 |
|---|---|---|
| id | SERIAL PK | |
| name | TEXT NOT NULL | 例如 "dna"、"rna" |
| category | TEXT | |

---

### sample_custody_events

| 列 | 类型 | 备注 |
|---|---|---|
| id | SERIAL PK | |
| sample_id | UUID FK → samples NOT NULL | |
| event_type | TEXT NOT NULL | |
| from_location | UUID FK → storage_locations | |
| to_location | UUID FK → storage_locations | |
| performed_by | UUID FK → users NOT NULL | |
| performed_at | TIMESTAMPTZ DEFAULT now() | |
| notes | TEXT | |
| metadata | JSONB DEFAULT '{}' | |

**领域类型**：`CustodyEvent`

---

### sample_qc_results

| 列 | 类型 | 备注 |
|---|---|---|
| id | SERIAL PK | |
| sample_id | UUID FK → samples NOT NULL | |
| qc_type | TEXT NOT NULL | |
| method | TEXT | |
| result_value | NUMERIC | |
| result_unit | TEXT | |
| pass_threshold | NUMERIC | |
| pass_fail | TEXT | 'passed' / 'failed' |
| performed_by | UUID FK → users NOT NULL | |
| performed_at | TIMESTAMPTZ DEFAULT now() | |
| notes | TEXT | |
| metadata | JSONB DEFAULT '{}' | |

**领域类型**：`QCResult`

---

### storage_locations

| 列 | 类型 | 备注 |
|---|---|---|
| id | UUID PK | |
| location_code | TEXT UNIQUE NOT NULL | |
| name | TEXT NOT NULL | |
| location_type | TEXT | |
| parent_id | UUID FK → storage_locations | 层级结构 |
| temperature_c | NUMERIC | |
| capacity | INTEGER | |
| current_count | INTEGER DEFAULT 0 | |
| is_occupied | BOOLEAN DEFAULT false | |
| created_at | TIMESTAMPTZ | |
| metadata | JSONB DEFAULT '{}' | |

**领域类型**：`StorageLocation`

---

### result_files

| 列 | 类型 | 备注 |
|---|---|---|
| id | UUID PK | |
| reaction_id | UUID FK → order_item_reactions NOT NULL | |
| order_id | UUID FK → orders NOT NULL | |
| file_kind | TEXT NOT NULL | 'ab1'、'seq'、'fasta'、'pdf'、'txt'、'zip'、'qc_report' |
| original_filename | TEXT NOT NULL | |
| storage_provider | TEXT NOT NULL | 'local' 或 's3' |
| storage_bucket | TEXT | S3 存储桶名称 |
| storage_key | TEXT NOT NULL | 存储路径 |
| mime_type | TEXT NOT NULL | |
| file_size_bytes | BIGINT NOT NULL | |
| checksum_sha256 | TEXT NOT NULL | |
| uploaded_by | UUID FK → users NOT NULL | |
| uploaded_at | TIMESTAMPTZ DEFAULT now() | |
| deleted_at | TIMESTAMPTZ | 软删除 |
| deleted_by | UUID FK → users | |
| notes | TEXT | |
| metadata | JSONB DEFAULT '{}' | |

**领域类型**：`ReactionResult`
**领域函数**：`uploadResultFile`、`softDeleteResultFile`、`getResultFileById`、`getResultDownloadInfo`、`getResultsByOrderId`、`getReactionsByOrderItemId`、`hasResultsForOrder`、`ensureReactionsExist`（在 `lib/domain/result.ts` 中）

---

### audit_log

| 列 | 类型 | 备注 |
|---|---|---|
| id | SERIAL PK | |
| user_id | UUID FK → users | 系统事件时为空 |
| action | TEXT NOT NULL | 'CREATE'、'UPDATE'、'DELETE'、'LOGIN'、'LOGIN_FAILED'、'STATUS_CHANGE'、'CUSTODY_EVENT'、'QC_RECORDED'、'UPLOAD_RESULT'、'DELETE_RESULT'、'ENABLE'、'DISABLE'、'RESTORE' |
| entity_type | TEXT NOT NULL | 'user'、'customer'、'order'、'sample'、'result_file' |
| entity_id | TEXT NOT UUID | 文本类型以支持非 UUID 标识符 |
| changes | JSONB | 差异或上下文 |
| ip_address | TEXT | |
| user_agent | TEXT | |
| created_at | TIMESTAMPTZ DEFAULT now() | |

**领域函数**：`logAudit()`（在 `lib/audit.ts` 中）

---

### schema_migrations

| 列 | 类型 | 备注 |
|---|---|---|
| version | TEXT PK | 迁移文件名 |
| applied_at | TIMESTAMPTZ | |

---

## 状态枚举

### SampleStatus

```
draft → submitted → registered → received → qc_pending
  → qc_passed / qc_failed
  → in_storage → in_prep → sequencing → analysis
  → completed → archived → destroyed

分支：
  qc_failed → in_storage 或 destroyed
  in_storage → returned
  destroyed → （终态）
  returned → （终态）
```

有效转换在 `lib/domain/sample.ts` 中通过 `VALID_TRANSITIONS` 映射强制执行。

### OrderStatus

```
draft → submitted → quoted → confirmed → in_progress
  → completed → invoiced → paid

分支：
  draft → cancelled
  submitted → draft（撤销）、cancelled
  quoted → cancelled
  confirmed → cancelled
  in_progress → cancelled
  cancelled → （终态）
  paid → （终态）
```

有效转换在 `lib/domain/order.ts` 中通过 `VALID_ORDER_TRANSITIONS` 映射强制执行。

---

## 序列

| 序列 | 格式 | 使用者 |
|---|---|---|
| `sample_code_seq` | `SAM-YYYYMMDD-NNNN` | `samples.sample_code` |
| `order_code_seq` | `ORD-YYYYMMDD-NNNN` | `orders.order_code` |
| `customer_code_seq` | `CUST-NNNNN` | `customers.customer_code` |

---

## 迁移

`lib/db/migrations/` 中的编号 SQL 文件：

| # | 文件 | 用途 |
|---|---|---|
| 001 | `create_users.sql` | 用户表 |
| 002 | `create_customers.sql` | 客户 + 联系人 |
| 003 | `create_samples.sql` | 样品、类型、保管、QC、存储 |
| 004 | `create_orders.sql` | 订单 + 项目 |
| 005 | `customer_user_link.sql` | Portal 用户链接 |
| 006 | `add_constraints.sql` | 外键、索引 |
| 007 | `code_sequences.sql` | 代码生成序列 |
| 008 | `audit_entity_id_text.sql` | 审计日志 entity_id 改为 TEXT |
| 009 | `portal_submitted_status.sql` | Portal 草稿/提交流程 |
| 010 | `seed_roles.sql` | 默认角色和权限 |
| 011 | `last_login_trigger.sql` | 自动更新 last_login_at |
| 012 | `reaction_results.sql` | order_item_reactions + result_files |
| 013 | `result_permissions.sql` | 结果上传/下载权限 |

使用 `deno task migrate` 运行。每个文件在事务中执行。在 `schema_migrations` 中跟踪。
