# OpenAPI 骨架 — 第一轮报告

**日期**：2026-06-20 **输出**：`docs/api/openapi-v1-skeleton.json`（273
行，有效的 OpenAPI 3.1 JSON）

---

## 阅读的文件

| 文件                                                   | 用途                                                          |
| ------------------------------------------------------ | ------------------------------------------------------------- |
| `docs/api/api-contract-notes.md`                       | 完整端点清单、认证模型、请求/响应形状、错误码、分页约定       |
| `docs/api-reference.md`                                | 带参数表和错误码矩阵的用户 API 参考                           |
| `.agents/skills/sams-ai/references/data-dictionary.md` | 数据库模式、列类型、外键关系、状态枚举值                      |
| `lib/domain/types.ts`                                  | 所有领域实体、过滤器、PaginatedResult 的 TypeScript 接口      |
| `lib/errors.ts`                                        | AppError 子类 — code、message、HTTP 状态映射                  |
| `lib/pagination.ts`                                    | `paginateParams()` 钳制逻辑（page ≥ 1、limit 1–100、默认 20） |

---

## 创建的组件

### 枚举（4 个）

| 枚举           | 值                                          | 来源                                                                         |
| -------------- | ------------------------------------------- | ---------------------------------------------------------------------------- |
| `CustomerType` | `["standard"]`                              | `types.ts` — `type: string`，数据库默认 `'standard'`。代码库中仅观察到此值。 |
| `OrderStatus`  | 9 个值：`draft` → `paid` + `cancelled`      | `types.ts` 联合类型 + `data-dictionary.md` 转换图                            |
| `SampleStatus` | 15 个值：`draft` → `destroyed` + `returned` | `types.ts` 联合类型 + `data-dictionary.md` 转换图                            |
| `Priority`     | `["low", "normal", "high", "urgent"]`       | 数据库默认 `'normal'`；从过滤器用法推断。源代码中未显式枚举。                |

### 领域模式（4 个）

| 模式             | 属性数 | 说明                                                                   |
| ---------------- | ------ | ---------------------------------------------------------------------- |
| `Customer`       | 18 个  | 完全匹配 `lib/domain/types.ts` 的 `Customer` 接口。可空字段已标记。    |
| `Order`          | 26 个  | 包含报价字段、配送字段、内部备注。                                     |
| `OrderItem`      | 16 个  | 服务类型/名称、定价、测序配置。                                        |
| `Sample`         | 40 个  | 最大实体 — 包含 QC、存储、处置、吸收比。                               |
| `ReactionResult` | 17 个  | 文件元数据、存储提供者、校验和。`fileKind` 约束为合约注释中的 7 个值。 |

### 基础设施模式（2 个）

| 模式         | 用途                                                                                                                                   |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `Error`      | 信封：`{ error: { code, message?, requestId?, details? } }`。Code 枚举覆盖合约注释中的所有 10 个码（6 个来自 `AppError` + 4 个内联）。 |
| `Pagination` | `{ page, limit, total, totalPages }`。根据 `lib/pagination.ts` 限制钳制 1–100。                                                        |

### 安全

- `SessionAuth` — cookie `sams_session` 中的 apiKey。全局安全默认已应用；Health
  端点显式覆盖为 `[]`。

### 标签

6 个标签匹配路由组：Health、Customers、Orders、Samples、Results、Portal。

### 路径

仅包含 `/health`（GET）作为具体端点。完整端点列表根据任务约束延迟到下一个块。

---

## 不确定性与决策

1. **Priority 枚举值**：源代码仅显示数据库默认 `'normal'` 和过滤器参数
   `priority`。值 `low`、`normal`、`high`、`urgent` 从常见模式推断 —
   **未在代码中确认**。数据字典和 types.ts 将 priority 视为自由形式
   `string`。考虑将此枚举缩小到仅 `["normal"]`，或在读取处理器时添加更多值。

2. **CustomerType 枚举**：仅确认 `"standard"`（数据库默认）。可能有其他值（如
   `"academic"`、`"corporate"`）在当前源代码中不可见。模式目前仅列出已确认的值。

3. **Sample.qcStatus**：Types.ts 定义为 `string`，非联合类型。合约注释显示
   `'passed'` 和 `'failed'` 作为值。保留为普通 `string`
   并附带描述说明而非枚举，因为可能存在其他值。

4. **可空 vs 可选**：OpenAPI 3.1 使用 `nullable: true` 表示 JSON `null`，使用
   `required` 的缺失表示创建时可选。骨架使用 `required`
   基于数据库始终填充的字段（自动生成字段）。创建请求体将有不同的必需集 —
   在端点块中定义。

5. **枚举使用
   `$ref`**：`Customer.type`、`Order.status`、`Order.priority`、`Sample.status`
   都使用 `$ref` 引用枚举模式而非内联枚举，保持规范 DRY。

6. **OrderItem.status**：types.ts 中自由形式字符串 `"pending"`
   默认值。未定义枚举 — 保留为普通字符串。

---

## 验证

- [x] 有效 JSON（`python3 json.load()`）
- [x] 有效 OpenAPI 3.1
      结构（`openapi`、`info`、`servers`、`tags`、`securitySchemes`、`paths`、`components`）
- [x] 低于 700 行（273 行）
- [x] 仅 `/health` 路径 — 无完整端点列表
- [x] 所有 10
      个请求的组件存在（Error、Pagination、Customer、Order、OrderItem、Sample、ReactionResult +
      4 个枚举）
- [x] `deno fmt` — 无需更改（JSON 文件，非 TS）
- [x] `deno task check` — 通过（未修改源代码）

---

## 下一个块提示

```
读取 docs/api/openapi-v1-skeleton.json 和 docs/api/api-contract-notes.md。
使用所有 Customer 端点扩展 OpenAPI 规范：
- GET /api/v1/customers（带分页和过滤器的列表）
- POST /api/v1/customers（创建）
- GET /api/v1/customers/{id}（按 ID 获取）
- PATCH /api/v1/customers/{id}（部分更新）
- DELETE /api/v1/customers/{id}（软删除）

将请求/响应模式添加为组件：
- CustomerCreate（必需：name）
- CustomerUpdate（所有字段可选）
- CustomerListResponse（data: Customer[], pagination: Pagination）
- CustomerResponse（data: Customer）
- DeleteResponse（data: { success: true }）

每个路径必须包含：operationId、summary、tags、security（描述中的权限字符串）、请求体（如适用）、所有响应码（200/201/400/401/403/404/409/500）引用 Error 模式。
写入 docs/api/openapi-v1-customers.json（合并到骨架或独立文件）。
报告到 docs/agent-reports/openapi-customers-r2.md。
```
